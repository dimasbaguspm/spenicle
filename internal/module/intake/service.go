package intake

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
)

const (
	settingKey  = "intake"
	pollWindow  = 48 * time.Hour
	burst       = 50
	maxWatches  = 50
	maxBodySize = 16 << 10
	snippetSize = 200
	captureKind = "email"
	purgeBatch  = 200
	outcomeSame = "unchanged"
)

type Service struct {
	store       Store
	queue       Captures
	settings    SettingStore
	sealer      seal.Sealer
	mailbox     Mailbox
	retention   time.Duration
	artifactMax int64
}

type SettingStore interface {
	Setting(ctx context.Context, key string) (string, bool, error)
	SetSetting(ctx context.Context, key, value string) error
}

func New(
	store Store,
	queue Captures,
	settings SettingStore,
	sealer seal.Sealer,
	mailbox Mailbox,
	retention time.Duration,
	artifactMax int64,
) *Service {
	return &Service{
		store: store, queue: queue, settings: settings, sealer: sealer, mailbox: mailbox,
		retention: retention, artifactMax: artifactMax,
	}
}

var _ Contract = (*Service)(nil)

func (s *Service) Config(ctx context.Context) (Config, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Intake.Config")
	defer endSpan()

	sealed, found, err := s.settings.Setting(ctx, settingKey)
	if err != nil {
		return Config{}, err
	}

	if !found {
		return Config{}, nil
	}

	plain, err := s.sealer.Open(ctx, sealed)
	if err != nil {
		return Config{}, fmt.Errorf("open intake config: %w", err)
	}

	var config Config
	if err := json.Unmarshal(plain, &config); err != nil {
		return Config{}, fmt.Errorf("decode intake config: %w", err)
	}

	config.Watchlist = normalizeWatches(config.Watchlist)

	return config, nil
}

func (s *Service) Configure(ctx context.Context, in Config) (Config, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Intake.Configure")
	defer endSpan()

	config := Config{Enabled: in.Enabled, Watchlist: normalizeWatches(in.Watchlist)}

	if config.Enabled && len(activeWatches(config.Watchlist)) == 0 {
		return Config{}, ErrNoWatchlist
	}

	plain, err := json.Marshal(config)
	if err != nil {
		return Config{}, fmt.Errorf("encode intake config: %w", err)
	}

	sealed, err := s.sealer.Seal(ctx, plain)
	if err != nil {
		return Config{}, fmt.Errorf("seal intake config: %w", err)
	}

	if err := s.settings.SetSetting(ctx, settingKey, sealed); err != nil {
		return Config{}, fmt.Errorf("store intake config: %w", err)
	}

	return config, nil
}

func (s *Service) Poll(ctx context.Context, now time.Time) (Result, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Intake.Poll")
	defer endSpan()

	config, err := s.Config(ctx)
	if err != nil {
		return Result{}, err
	}

	watches := activeWatches(config.Watchlist)

	if !config.Enabled || len(watches) == 0 {
		return Result{}, ErrNotConfigured
	}

	refs, err := s.mailbox.List(ctx, now.Add(-pollWindow), burst, watches)
	if err != nil {
		return Result{}, err
	}

	known, err := s.store.KnownMailRefs(ctx, s.mailbox.Source(), refs)
	if err != nil {
		return Result{}, err
	}

	var result Result

	for _, ref := range refs {
		if known[ref] {
			result.Unchanged++

			continue
		}

		result.Indexed++

		switch s.pollOne(ctx, ref, watches, now) {
		case constant.MailStatusCaptured:
			result.Captured++
		case constant.MailStatusSkipped:
			result.Skipped++
		case constant.MailStatusFailed:
			result.Failed++
		case outcomeSame:
			result.Unchanged++
		}
	}

	s.recordMetrics(ctx, result)

	return result, nil
}

func (s *Service) Refresh(
	ctx context.Context,
	ref string,
	now time.Time,
) (entity.MailMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Intake.Refresh")
	defer endSpan()

	known, found, err := s.store.MailMessageByRef(ctx, ref)
	if err != nil {
		return entity.MailMessage{}, err
	}

	if !found {
		return entity.MailMessage{}, fmt.Errorf("%w: mail message %s", entity.ErrNotFound, ref)
	}

	message, err := s.mailbox.Fetch(ctx, known.MessageRef)
	if errors.Is(err, ErrGone) {
		known.Status = constant.MailStatusGone
		known.LastSyncedAt = now

		return s.store.UpdateMailMessage(ctx, known)
	}

	if err != nil {
		known.Attempts++
		known.LastError = err.Error()
		known.LastSyncedAt = now

		if _, updateErr := s.store.UpdateMailMessage(ctx, known); updateErr != nil {
			return entity.MailMessage{}, updateErr
		}

		return entity.MailMessage{}, err
	}

	parsed := parseMail(message.Raw)

	if message.Revision == known.ProviderRevision {
		known.Subject = message.Subject

		known.FromAddress, known.FromName = splitSender(message.From)

		if known.ContentPurgedAt == nil {
			known.Snippet = snippetOf(parsed.Body)
			known.BodyText = parsed.Body
		} else {
			known.Snippet = ""
			known.BodyText = ""
		}

		known.LastSyncedAt = now

		return s.store.UpdateMailMessage(ctx, known)
	}

	// A newer revision is a new capture: nothing here mutates an old one, and the old
	// row points forward instead of disappearing.
	config, _ := s.Config(ctx)

	fresh := s.capture(ctx, message, matchWatch(message, activeWatches(config.Watchlist)),
		parsed, now)

	known.SupersededBy = fresh.Ref
	known.LastSyncedAt = now

	if _, err := s.store.UpdateMailMessage(ctx, known); err != nil {
		return entity.MailMessage{}, err
	}

	return fresh, nil
}

// Capture turns a stored mail into a capture on demand, with the same dedupe key a poll uses,
// so asking twice is asking once. A mail that already became one answers its own row.
func (s *Service) Capture(
	ctx context.Context,
	ref string,
	now time.Time,
) (entity.MailMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Intake.Capture")
	defer endSpan()

	known, found, err := s.store.MailMessageByRef(ctx, ref)
	if err != nil {
		return entity.MailMessage{}, err
	}

	if !found {
		return entity.MailMessage{}, fmt.Errorf("%w: mail message %s", entity.ErrNotFound, ref)
	}

	if known.CaptureRef != "" {
		return known, nil
	}

	if strings.TrimSpace(known.BodyText) == "" {
		return entity.MailMessage{}, ErrNothingToCapture
	}

	created, _, err := s.queue.Create(ctx, captures.CreateInput{
		IdempotencyKey: clientIDOf(known),
		Kind:           captureKind,
		RawText:        buildTextOf(known),
		ReceivedAt:     known.ReceivedAt,
	})
	if err != nil {
		return entity.MailMessage{}, err
	}

	known.CaptureRef = created.Ref
	known.Status = constant.MailStatusCaptured
	known.SkipReason = ""
	known.LastSyncedAt = now

	return s.store.UpdateMailMessage(ctx, known)
}

func (s *Service) MessageByRef(
	ctx context.Context,
	ref string,
) (entity.MailMessage, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Intake.MessageByRef")
	defer endSpan()

	return s.store.MailMessageByRef(ctx, ref)
}

func (s *Service) Messages(
	ctx context.Context,
	filter entity.MailMessageFilter,
) ([]entity.MailMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Intake.Messages")
	defer endSpan()

	return s.store.ListMailMessages(ctx, filter)
}

func (s *Service) Sweep(ctx context.Context, now time.Time) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Intake.Sweep")
	defer endSpan()

	expired, err := s.store.ExpiredMailBodies(ctx, now.Add(-s.retention), purgeBatch)
	if err != nil {
		return 0, err
	}

	purged := 0

	for _, message := range expired {
		changed, purgeErr := s.store.PurgeMailBody(ctx, message.Ref, now)
		if purgeErr != nil {
			return purged, purgeErr
		}

		if changed {
			purged++
		}
	}

	return purged, nil
}

// recordMetrics turns one poll's counts into the four bounded outcomes the counter takes.
func (s *Service) recordMetrics(ctx context.Context, result Result) {
	telemetry.RecordMailMessages(ctx, telemetry.OutcomeCaptured, int64(result.Captured))
	telemetry.RecordMailMessages(ctx, telemetry.OutcomeSkipped, int64(result.Skipped))
	telemetry.RecordMailMessages(ctx, telemetry.OutcomeFailed, int64(result.Failed))
	telemetry.RecordMailMessages(ctx, telemetry.OutcomeUnchanged, int64(result.Unchanged))
}

// pollOne reads one handle the instance has not stored yet, and records the failure as a
// row when the provider refuses it, so one bad message never drops the rest of the batch.
func (s *Service) pollOne(
	ctx context.Context,
	ref string,
	watches []Watch,
	now time.Time,
) string {
	message, err := s.mailbox.Fetch(ctx, ref)
	if err != nil {
		s.recordFailure(ctx, ref, err, now)

		return constant.MailStatusFailed
	}

	return s.ingest(ctx, message, watches, now)
}

func (s *Service) ingest(
	ctx context.Context,
	message Mail,
	watches []Watch,
	now time.Time,
) string {
	known, found, err := s.store.MailMessageBySource(ctx, s.mailbox.Source(), message.Ref)
	if err != nil {
		return constant.MailStatusFailed
	}

	if found {
		known.LastSyncedAt = now
		_, _ = s.store.UpdateMailMessage(ctx, known)

		return outcomeSame
	}

	return s.capture(ctx, message, matchWatch(message, watches), parseMail(message.Raw), now).Status
}

func (s *Service) capture(
	ctx context.Context,
	message Mail,
	watch Watch,
	parsed parsedMail,
	now time.Time,
) entity.MailMessage {
	artifact := preferredAttachment(parsed.Attachments, s.artifactMax)

	if parsed.Body == "" && artifact == nil {
		return s.record(ctx, message, watch, parsed, now, constant.MailStatusSkipped,
			constant.MailSkipNoBody, "")
	}

	created, fresh, err := s.queue.Create(ctx, captures.CreateInput{
		IdempotencyKey: clientID(message),
		Kind:           captureKind,
		RawText:        buildText(message, parsed.Body),
		ReceivedAt:     message.ReceivedAt,
		Artifact:       artifact,
	})
	if err != nil {
		return s.record(ctx, message, watch, parsed, now, constant.MailStatusFailed,
			constant.MailErrorParse, "")
	}

	if !fresh {
		// The capture the key already named is still the one this mail became, so the row
		// points at it instead of hiding the relationship.
		return s.record(ctx, message, watch, parsed, now, constant.MailStatusSkipped,
			constant.MailSkipDuplicate, created.Ref)
	}

	return s.record(ctx, message, watch, parsed, now, constant.MailStatusCaptured, "",
		created.Ref)
}

func (s *Service) record(
	ctx context.Context,
	message Mail,
	watch Watch,
	parsed parsedMail,
	now time.Time,
	status, skipReason, captureRef string,
) entity.MailMessage {
	fromAddress, fromName := splitSender(message.From)

	saved, err := s.store.InsertMailMessage(ctx, entity.MailMessage{
		Source:           s.mailbox.Source(),
		MessageRef:       message.Ref,
		ThreadRef:        message.ThreadRef,
		MessageIDHeader:  message.MessageID,
		ProviderRevision: message.Revision,
		Subject:          message.Subject,
		FromAddress:      fromAddress,
		FromName:         fromName,
		Snippet:          snippetOf(parsed.Body),
		BodyText:         parsed.Body,
		WatchKind:        watch.Kind,
		WatchPattern:     watch.Pattern,
		ReceivedAt:       message.ReceivedAt,
		ObservedAt:       now,
		CaptureRef:       captureRef,
		Status:           status,
		SkipReason:       skipReason,
		LastSyncedAt:     now,
	})
	if err != nil {
		return entity.MailMessage{Status: constant.MailStatusFailed}
	}

	return saved
}

// recordFailure keeps a mail the provider refused to hand over in the listing, so the
// operator sees one row that says why instead of a poll that quietly missed a receipt.
func (s *Service) recordFailure(ctx context.Context, ref string, cause error, now time.Time) {
	_, _ = s.store.InsertMailMessage(ctx, entity.MailMessage{
		Source:       s.mailbox.Source(),
		MessageRef:   ref,
		ReceivedAt:   now,
		ObservedAt:   now,
		Status:       constant.MailStatusFailed,
		LastError:    cause.Error(),
		LastSyncedAt: now,
	})
}

func normalizeWatches(in []Watch) []Watch {
	out := make([]Watch, 0, len(in))
	seen := map[string]bool{}

	for _, watch := range in {
		kind := strings.ToLower(strings.TrimSpace(watch.Kind))
		pattern := strings.ToLower(strings.TrimSpace(watch.Pattern))

		if pattern == "" || (kind != constant.MailWatchSender &&
			kind != constant.MailWatchSubject) {
			continue
		}

		key := kind + "|" + pattern
		if seen[key] || len(out) == maxWatches {
			continue
		}

		seen[key] = true

		out = append(out, Watch{Kind: kind, Pattern: pattern, Enabled: watch.Enabled})
	}

	return out
}

// splitSender reads the two facts a list shows beside a subject: who sent it, and what
// the mailbox calls them. An unparsable header still names the sender verbatim.
func splitSender(from string) (string, string) {
	trimmed := strings.TrimSpace(from)
	if trimmed == "" {
		return "", ""
	}

	open := strings.LastIndex(trimmed, "<")
	closeAt := strings.LastIndex(trimmed, ">")

	if open >= 0 && closeAt > open {
		address := strings.ToLower(strings.TrimSpace(trimmed[open+1 : closeAt]))
		name := strings.Trim(strings.TrimSpace(trimmed[:open]), `"`)

		return address, name
	}

	return strings.ToLower(trimmed), ""
}

// clientID is the idempotency key: the Message-ID when the provider gives one, and the
// handle otherwise, so a re-poll or a re-delivery is a no-op downstream.
func clientID(message Mail) string {
	if message.MessageID != "" {
		return "mail:" + message.MessageID
	}

	return "mail:" + message.Ref
}

func clientIDOf(message entity.MailMessage) string {
	if message.MessageIDHeader != "" {
		return "mail:" + message.MessageIDHeader
	}

	return "mail:" + message.MessageRef
}

func buildTextOf(message entity.MailMessage) string {
	subject := strings.TrimSpace(message.Subject)
	if subject == "" {
		return message.BodyText
	}

	return subject + "\n\n" + message.BodyText
}

func activeWatches(watches []Watch) []Watch {
	active := make([]Watch, 0, len(watches))

	for _, watch := range watches {
		if watch.Active() {
			active = append(active, watch)
		}
	}

	return active
}

// matchWatch is what a mail is filed under: the first active watch its sender or subject
// satisfies, matched the way the provider was asked, so the row explains why it arrived.
func matchWatch(message Mail, watches []Watch) Watch {
	address, name := splitSender(message.From)
	subject := strings.ToLower(message.Subject)

	for _, watch := range watches {
		switch watch.Kind {
		case constant.MailWatchSender:
			if senderMatches(watch.Pattern, address, name) {
				return watch
			}
		case constant.MailWatchSubject:
			if strings.Contains(subject, watch.Pattern) {
				return watch
			}
		}
	}

	return Watch{}
}

func senderMatches(pattern, address, name string) bool {
	if strings.HasPrefix(pattern, "@") {
		return domainOf(address) == strings.TrimPrefix(pattern, "@")
	}

	if strings.Contains(pattern, "@") {
		return address == pattern
	}

	return strings.Contains(address, pattern) || strings.Contains(name, pattern)
}

func domainOf(address string) string {
	if at := strings.LastIndex(address, "@"); at >= 0 {
		return address[at+1:]
	}

	return address
}

func buildText(message Mail, body string) string {
	subject := strings.TrimSpace(message.Subject)
	if subject == "" {
		return body
	}

	return subject + "\n\n" + body
}

func snippetOf(body string) string {
	collapsed := strings.Join(strings.Fields(body), " ")
	runes := []rune(collapsed)

	if len(runes) <= snippetSize {
		return collapsed
	}

	return strings.TrimSpace(string(runes[:snippetSize]))
}

// preferredAttachment picks the one document a capture can carry: the artifacts table keeps
// one per capture, and a receipt is a PDF or a picture before it is anything else.
func preferredAttachment(attachments []attachment, ceiling int64) *extraction.Artifact {
	for _, candidate := range attachments {
		if len(candidate.Bytes) == 0 || int64(len(candidate.Bytes)) > ceiling {
			continue
		}

		contentType := strings.ToLower(candidate.ContentType)
		if contentType != "application/pdf" && !strings.HasPrefix(contentType, "image/") {
			continue
		}

		return &extraction.Artifact{
			Filename:    candidate.Filename,
			ContentType: candidate.ContentType,
			Bytes:       candidate.Bytes,
		}
	}

	return nil
}
