package captures

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/notify"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
)

type Service struct {
	captures  repository.Captures
	entries   Ledger
	sealer    seal.Sealer
	blobs     ArtifactStore
	artifacts ArtifactRows
	recurring RecurringSource
	clock     TimeSource
	provider  extraction.Provider
	notifier  notify.Notifier
}

type TimeSource interface{ Now() time.Time }

func New(
	captures repository.Captures,
	entries Ledger,
	sealer seal.Sealer,
	blobs ArtifactStore,
	artifacts ArtifactRows,
	provider extraction.Provider,
	recurring RecurringSource,
	clock TimeSource,
	notifier notify.Notifier,
) *Service {
	return &Service{
		captures: captures, entries: entries, sealer: sealer, blobs: blobs, artifacts: artifacts,
		provider: provider, recurring: recurring, clock: clock, notifier: notifier,
	}
}

var _ Contract = (*Service)(nil)

func (s *Service) Create(ctx context.Context, in CreateInput) (entity.Capture, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.Create")
	defer endSpan()

	if !knownKind(in.Kind) {
		return entity.Capture{}, false, fmt.Errorf("%w: %q", entity.ErrUnknownCaptureKind, in.Kind)
	}

	key := dedupeKey(in)

	existing, found, err := s.captures.CaptureByDedupeKey(ctx, key)
	if err != nil {
		return entity.Capture{}, false, err
	}

	if found {
		opened, openErr := s.open(ctx, existing)

		return opened, false, openErr
	}

	rawText, err := s.sealText(ctx, in.RawText)
	if err != nil {
		return entity.Capture{}, false, err
	}

	receivedAt := in.ReceivedAt
	if receivedAt.IsZero() {
		receivedAt = s.clock.Now()
	}

	record, err := s.putArtifact(ctx, in.Artifact)
	if err != nil {
		return entity.Capture{}, false, err
	}

	stored, created, err := s.insertCapture(ctx, in, key, rawText, receivedAt, record)
	if err != nil {
		return entity.Capture{}, false, err
	}

	if !created {
		return stored, false, nil
	}

	opened, err := s.submitNow(ctx, stored)
	if err == nil {
		s.notifyReady(ctx, opened)
	}

	return opened, true, err
}

func (s *Service) List(
	ctx context.Context,
	filter entity.CaptureFilter,
) ([]entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.List")
	defer endSpan()

	stored, err := s.captures.ListCaptures(ctx, filter)
	if err != nil {
		return nil, err
	}

	out := make([]entity.Capture, 0, len(stored))

	for _, capture := range stored {
		opened, openErr := s.open(ctx, capture)
		if openErr != nil {
			return nil, openErr
		}

		out = append(out, opened)
	}

	return out, nil
}

func (s *Service) Approve(
	ctx context.Context,
	ref string,
	in ApproveInput,
) (entity.Entry, entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.Approve")
	defer endSpan()

	capture, err := s.pending(ctx, ref)
	if err != nil {
		return entity.Entry{}, entity.Capture{}, err
	}

	if in.EntryRef != "" {
		return s.resolveAgainst(ctx, capture, in.EntryRef)
	}

	err = approvable(&capture)
	if err != nil {
		return entity.Entry{}, entity.Capture{}, err
	}

	entry, err := s.buildApproval(ctx, capture, in)
	if err != nil {
		return entity.Entry{}, entity.Capture{}, err
	}

	now := s.clock.Now()
	capture.Status = constant.CaptureStatusApproved
	capture.ResolutionNote = ""
	capture.ResolvedAt = &now

	saved, err := s.captures.Approve(ctx, capture, entry)
	if err != nil {
		return entity.Entry{}, entity.Capture{}, err
	}

	capture.ResolvedEntryRef = saved.Ref

	telemetry.RecordLedgerPost(ctx, saved.Source, int64(len(saved.Postings)))
	telemetry.RecordCaptureTransition(ctx, capture.Kind, constant.CaptureStatusApproved)

	reloaded, found, err := s.captures.CaptureByRef(ctx, capture.Ref)
	if err != nil {
		return entity.Entry{}, entity.Capture{}, err
	}

	if !found {
		return entity.Entry{}, entity.Capture{}, fmt.Errorf("%w: capture %s", entity.ErrNotFound, capture.Ref)
	}

	resolved, err := s.open(ctx, reloaded)
	if err == nil {
		body := ""
		if s.entries != nil {
			body = s.entries.EntrySummary(ctx, saved)
		}

		notify.Publish(ctx, s.notifier, notify.EntryPosted(saved.Ref, body))
	}

	return saved, resolved, err
}

func approvable(capture *entity.Capture) error {
	const approved = constant.CaptureStatusApproved
	if err := capture.Transition(approved); err == nil {
		capture.Status = approved

		return nil
	}

	switch capture.Status {
	case constant.CaptureStatusFailed, constant.CaptureStatusExtracting:
		capture.Status = constant.CaptureStatusPending
		if err := capture.Transition(approved); err != nil {
			return err
		}

		capture.Status = approved

		return nil
	default:
		return fmt.Errorf("%w: %s to %s", entity.ErrInvalidState, capture.Status, approved)
	}
}

func (s *Service) Reject(ctx context.Context, ref, reason string) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.Reject")
	defer endSpan()

	capture, err := s.pending(ctx, ref)
	if err != nil {
		return entity.Capture{}, err
	}

	sealedNote, err := s.sealText(ctx, reason)
	if err != nil {
		return entity.Capture{}, err
	}

	return s.resolve(ctx, capture, constant.CaptureStatusRejected, sealedNote, "")
}

func (s *Service) Retry(ctx context.Context, ref string) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.Retry")
	defer endSpan()

	capture, err := s.pending(ctx, ref)
	if err != nil {
		return entity.Capture{}, err
	}

	extractor, err := s.extractorFor(ctx, capture.ExtractionRail)
	if err != nil {
		return entity.Capture{}, err
	}

	if extractor == nil {
		return entity.Capture{}, fmt.Errorf("%w: no extraction rail is configured", entity.ErrInvalidState)
	}

	if capture.JobRef == "" {
		return entity.Capture{}, fmt.Errorf("%w: capture %s was never submitted", entity.ErrInvalidState, ref)
	}

	report, err := extractor.Poll(ctx, capture.JobRef)
	if errors.Is(err, extraction.ErrNoPolling) {
		return entity.Capture{}, fmt.Errorf(
			"%w: the %s rail answers in one call, there is nothing to poll",
			entity.ErrInvalidState, capture.ExtractionRail,
		)
	}

	if err != nil {
		return entity.Capture{}, err
	}

	updated, err := s.applyReport(ctx, capture, report)
	if err != nil {
		return entity.Capture{}, err
	}

	opened, openErr := s.open(ctx, updated)
	if openErr == nil {
		s.notifyReady(ctx, opened)
	}

	return opened, openErr
}

func (s *Service) Enqueue(ctx context.Context, in EnqueueInput) (entity.Capture, bool, error) {
	return enqueue(ctx, s.captures, s.sealer, s.clock, in, s.notifier)
}

func (s *Service) AnyExtractingOnRail(ctx context.Context, rail string) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.AnyExtractingOnRail")
	defer endSpan()

	return s.captures.AnyExtractingOnRail(ctx, rail)
}

// submitNow sends the document in the request that stored it, so the person reads the draft
// instead of waiting for the worker's sweep. The claim is what keeps that sweep from sending the
// same document twice, and an unanswered claim is what the sweep retries once the window passes.
func (s *Service) submitNow(ctx context.Context, capture entity.Capture) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.SubmitNow")
	defer endSpan()

	extractor, err := s.currentExtractor(ctx)
	if err != nil {
		return entity.Capture{}, err
	}

	if extractor == nil {
		return s.open(ctx, capture)
	}

	artifact, ok := s.pendingInput(ctx, capture)
	if !ok {
		return s.open(ctx, capture)
	}

	claimed, ok, err := s.captures.ClaimExtraction(ctx, capture.Ref)
	if err != nil {
		return entity.Capture{}, err
	}

	if !ok {
		return s.open(ctx, capture)
	}

	settled, err := s.extract(ctx, extractor, claimed, artifact)
	if err != nil {
		return entity.Capture{}, err
	}

	return s.open(ctx, settled)
}

func (s *Service) currentExtractor(ctx context.Context) (extraction.Extractor, error) {
	if s.provider == nil {
		return nil, nil //nolint:nilnil // nil provider is the manual-entry test fixture
	}

	return s.provider.Current(ctx)
}

// extractorFor keeps a capture with the rail that produced its job ref, so switching the
// active provider never sends an old job's poll to the new vendor.
//
//nolint:ireturn // the provider seam returns the extractor interface by design
func (s *Service) extractorFor(ctx context.Context, rail string) (extraction.Extractor, error) {
	if rail == "" {
		return s.currentExtractor(ctx)
	}

	if resolver, ok := s.provider.(interface {
		For(ctx context.Context, rail string) (extraction.Extractor, error)
	}); ok {
		return resolver.For(ctx, rail)
	}

	return s.currentExtractor(ctx)
}

// pendingInput is what the rail reads. A photographed receipt is the document; a dictated line is
// the same capture with its document spelled out, so it goes to the same rail under the name a text
// file would carry. Without this, saying it parked a capture nothing would ever read.
func (s *Service) pendingInput(
	ctx context.Context,
	capture entity.Capture,
) (*extraction.Artifact, bool) {
	if artifact, ok := s.pendingArtifact(ctx, capture); ok {
		return artifact, true
	}

	line, err := openTextWith(ctx, s.sealer, capture.RawText)
	if err != nil || strings.TrimSpace(line) == "" {
		return nil, false
	}

	return textArtifact(line), true
}

func (s *Service) pendingArtifact(
	ctx context.Context,
	capture entity.Capture,
) (*extraction.Artifact, bool) {
	row, found, err := s.artifacts.ArtifactByCaptureRef(ctx, capture.Ref)
	if err != nil || !found || row.DeletedAt != nil {
		return nil, false
	}

	body, err := s.blobs.Open(ctx, row.SHA256)
	if err != nil {
		return nil, false
	}

	defer func() { _ = body.Close() }()

	content, err := io.ReadAll(body)
	if err != nil || len(content) == 0 {
		return nil, false
	}

	return &extraction.Artifact{
		Filename:    row.Filename,
		ContentType: row.ContentType,
		Bytes:       content,
	}, true
}

func (s *Service) putArtifact(ctx context.Context, artifact *extraction.Artifact) (filestore.Record, error) {
	if s.blobs == nil || artifact == nil || len(artifact.Bytes) == 0 {
		return filestore.Record{}, nil
	}

	record, err := s.blobs.Put(ctx, *artifact)
	if err != nil {
		return filestore.Record{}, fmt.Errorf("store artifact: %w", err)
	}

	return record, nil
}

func (s *Service) insertCapture(
	ctx context.Context,
	in CreateInput,
	key, rawText string,
	receivedAt time.Time,
	record filestore.Record,
) (entity.Capture, bool, error) {
	capture := entity.Capture{
		Kind:           in.Kind,
		Status:         constant.CaptureStatusPending,
		IdempotencyKey: in.IdempotencyKey,
		DedupeKey:      key,
		GroupLabel:     in.GroupLabel,
		ArtifactHash:   in.ArtifactHash,
		RawText:        rawText,
		ReceivedAt:     receivedAt,
	}

	var (
		stored entity.Capture
		err    error
	)

	if record.SHA256 != "" {
		stored, _, err = s.captures.InsertCaptureWithArtifact(ctx, capture, entity.Artifact{
			SHA256:      record.SHA256,
			ContentType: record.ContentType,
			Filename:    record.Filename,
			PlainBytes:  record.PlainBytes,
			StoredBytes: record.StoredBytes,
			CreatedAt:   s.clock.Now(),
		})
	} else {
		stored, err = s.captures.InsertCapture(ctx, capture)
	}

	if err == nil {
		return stored, true, nil
	}

	if !errors.Is(err, entity.ErrDuplicate) {
		return entity.Capture{}, false, err
	}

	existing, found, readErr := s.captures.CaptureByIdempotencyKey(ctx, in.IdempotencyKey)
	if readErr != nil {
		return entity.Capture{}, false, readErr
	}

	if !found {
		existing, found, readErr = s.captures.CaptureByDedupeKey(ctx, key)
		if readErr != nil {
			return entity.Capture{}, false, readErr
		}
	}

	if !found {
		return entity.Capture{}, false, err
	}

	opened, openErr := s.open(ctx, existing)

	return opened, false, openErr
}

// artifactOf is what the rail reads: the uploaded file when there is one, else the text
// itself, because SnapToJSON extracts an email or a pasted body as readily as a document.
func (s *Service) pending(ctx context.Context, ref string) (entity.Capture, error) {
	capture, found, err := s.captures.CaptureByRef(ctx, ref)
	if err != nil {
		return entity.Capture{}, err
	}

	if !found {
		return entity.Capture{}, fmt.Errorf("%w: capture %s", entity.ErrNotFound, ref)
	}

	if capture.IsResolved() {
		return entity.Capture{}, fmt.Errorf("%w: %s", entity.ErrCaptureResolved, capture.Status)
	}

	return capture, nil
}

func (s *Service) resolve(
	ctx context.Context,
	capture entity.Capture,
	status, note string,
	entryRef string,
) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.Resolve")
	defer endSpan()

	if err := capture.Transition(status); err != nil {
		return entity.Capture{}, err
	}

	now := s.clock.Now()

	capture.Status = status
	capture.ResolutionNote = note
	capture.ResolvedEntryRef = entryRef
	capture.ResolvedAt = &now

	updated, err := s.captures.UpdateCapture(ctx, capture)
	if err != nil {
		return entity.Capture{}, err
	}

	reloaded, found, readErr := s.captures.CaptureByRef(ctx, updated.Ref)
	if readErr != nil {
		return entity.Capture{}, readErr
	}

	if found {
		updated = reloaded
	}

	telemetry.RecordCaptureTransition(ctx, updated.Kind, status)

	return s.open(ctx, updated)
}

func (s *Service) notifyReady(ctx context.Context, capture entity.Capture) {
	if capture.Status != constant.CaptureStatusPending {
		return
	}

	notify.Publish(ctx, s.notifier,
		notify.CaptureReady(capture.Ref, captureSummary(capture)))
}

func (s *Service) open(ctx context.Context, capture entity.Capture) (entity.Capture, error) {
	return openCapture(ctx, s.sealer, capture)
}

func (s *Service) sealText(ctx context.Context, plain string) (string, error) {
	return sealTextWith(ctx, s.sealer, plain)
}

type draftEnvelope struct {
	Data       json.RawMessage        `json:"data,omitempty"`
	Valid      bool                   `json:"valid"`
	Violations []extraction.Violation `json:"violations,omitempty"`
}

func dedupeKey(in CreateInput) string {
	joined := strings.Join([]string{
		in.Kind, in.IdempotencyKey, in.ArtifactHash, in.RawText,
	}, "\x00")

	sum := sha256.Sum256([]byte(joined))

	return hex.EncodeToString(sum[:])
}

func knownKind(kind string) bool {
	switch kind {
	case constant.CaptureKindShare, constant.CaptureKindImage, constant.CaptureKindEmail,
		constant.CaptureKindStatement, constant.CaptureKindRecurring, constant.CaptureKindManual:
		return true
	default:
		return false
	}
}

func sourceOf(kind string) string {
	switch kind {
	case constant.CaptureKindShare:
		return constant.EntrySourceShare
	case constant.CaptureKindImage:
		return constant.EntrySourceShare
	case constant.CaptureKindEmail:
		return constant.EntrySourceEmail
	case constant.CaptureKindStatement:
		return constant.EntrySourceStatement
	case constant.CaptureKindRecurring:
		return constant.EntrySourceRecurring
	default:
		return constant.EntrySourceManual
	}
}

// recurringRuleID links an approval back to the rule that queued it, so
// (recurring_rule_id, occurred_on) stays unique and a replay cannot double-post.
func (s *Service) recurringRuleRef(ctx context.Context, capture entity.Capture) (string, error) {
	if capture.Kind != constant.CaptureKindRecurring {
		return "", nil
	}

	plain, err := openTextWith(ctx, s.sealer, capture.DraftJSON)
	if err != nil {
		return "", err
	}

	var draft entity.RecurringDraft
	if unmarshalErr := json.Unmarshal([]byte(plain), &draft); unmarshalErr != nil {
		return "", nil //nolint:nilerr // an unreadable draft is still approvable
	}

	return draft.RuleRef, nil
}

// recurringDedupeKey is the cross-run idempotency of one rule and one due date:
// the same occurrence queued twice is one row, however often the worker ticks.
func (s *Service) buildApproval(
	ctx context.Context,
	capture entity.Capture,
	in ApproveInput,
) (entity.Entry, error) {
	ruleRef, err := s.recurringRuleRef(ctx, capture)
	if err != nil {
		return entity.Entry{}, err
	}

	entry, created, err := s.entries.Build(ctx, entity.PostInput{
		OccurredOn:       in.OccurredOn,
		Note:             in.Note,
		PayeeRef:         in.PayeeRef,
		Currency:         in.Currency,
		Source:           sourceOf(capture.Kind),
		RecurringRuleRef: ruleRef,
		Postings:         in.Postings,
	})
	if err != nil {
		return entity.Entry{}, err
	}

	if !created {
		return entity.Entry{}, fmt.Errorf("%w: the entry already exists", entity.ErrDuplicate)
	}

	return entry, nil
}

func (s *Service) resolveAgainst(
	ctx context.Context,
	capture entity.Capture,
	entryRef string,
) (entity.Entry, entity.Capture, error) {
	entry, err := s.entries.Get(ctx, entryRef)
	if err != nil {
		return entity.Entry{}, entity.Capture{}, err
	}

	note, err := s.sealText(ctx, "matched "+entry.Ref)
	if err != nil {
		return entity.Entry{}, entity.Capture{}, err
	}

	resolved, err := s.resolve(ctx, capture, constant.CaptureStatusDuplicate, note, entry.Ref)
	if err != nil {
		return entity.Entry{}, entity.Capture{}, err
	}

	return entry, resolved, nil
}
