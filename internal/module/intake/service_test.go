package intake_test

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
)

const rawMail = "From: Bank Alerts <alerts@bank.example>\r\n" +
	"To: me@example.com\r\n" +
	"Subject: Card purchase\r\n" +
	"Message-Id: <abc@bank.example>\r\n" +
	"Content-Type: text/plain; charset=utf-8\r\n" +
	"\r\n" +
	"You spent 18000 at KOPI KENANGAN\r\n"

const rawReceipt = "From: Coffee Shop <receipts@shop.example>\r\n" +
	"Subject: Your receipt\r\n" +
	"Message-Id: <receipt@shop.example>\r\n" +
	"MIME-Version: 1.0\r\n" +
	"Content-Type: multipart/mixed; boundary=\"BOUND\"\r\n" +
	"\r\n" +
	"--BOUND\r\n" +
	"Content-Type: text/plain; charset=utf-8\r\n" +
	"\r\n" +
	"Your order total is 25000\r\n" +
	"--BOUND\r\n" +
	"Content-Type: application/pdf; name=\"receipt.pdf\"\r\n" +
	"Content-Disposition: attachment; filename=\"receipt.pdf\"\r\n" +
	"Content-Transfer-Encoding: base64\r\n" +
	"\r\n" +
	"JVBERi0xLjQK\r\n" +
	"--BOUND--\r\n"

const rawHTML = "From: Shop <shop@example.com>\r\n" +
	"Subject: Sale\r\n" +
	"Message-Id: <html@example.com>\r\n" +
	"Content-Type: text/html; charset=utf-8\r\n" +
	"\r\n" +
	"<html><body><p>Total <b>25000</b></p><script>not words</script></body></html>\r\n"

type fakeMailbox struct {
	refs    []string
	fetched map[string]intake.Mail
	watches []intake.Watch
	err     error
}

func (m *fakeMailbox) Source() string { return constant.MailSourceGmail }

func (m *fakeMailbox) List(
	_ context.Context,
	_ time.Time,
	_ int,
	watches []intake.Watch,
) ([]string, error) {
	m.watches = watches

	return m.refs, m.err
}

func (m *fakeMailbox) Fetch(_ context.Context, ref string) (intake.Mail, error) {
	if m.err != nil {
		return intake.Mail{}, m.err
	}

	return m.fetched[ref], nil
}

type fakeStore struct {
	bySource map[string]entity.MailMessage
	updated  []entity.MailMessage
	inserted []entity.MailMessage
	expired  []entity.MailMessage
}

func newStore() *fakeStore {
	return &fakeStore{bySource: map[string]entity.MailMessage{}}
}

func (s *fakeStore) InsertMailMessage(
	_ context.Context,
	message entity.MailMessage,
) (entity.MailMessage, error) {
	message.Ref = "ref-" + message.MessageRef
	s.bySource[message.MessageRef] = message
	s.inserted = append(s.inserted, message)

	return message, nil
}

func (s *fakeStore) MailMessageByRef(
	_ context.Context,
	ref string,
) (entity.MailMessage, bool, error) {
	for _, message := range s.bySource {
		if message.Ref == ref {
			return message, true, nil
		}
	}

	return entity.MailMessage{}, false, nil
}

func (s *fakeStore) MailMessageBySource(
	_ context.Context,
	_ string,
	messageRef string,
) (entity.MailMessage, bool, error) {
	message, found := s.bySource[messageRef]

	return message, found, nil
}

func (s *fakeStore) UpdateMailMessage(
	_ context.Context,
	message entity.MailMessage,
) (entity.MailMessage, error) {
	s.bySource[message.MessageRef] = message
	s.updated = append(s.updated, message)

	return message, nil
}

func (s *fakeStore) ListMailMessages(
	_ context.Context,
	_ entity.MailMessageFilter,
) ([]entity.MailMessage, error) {
	out := make([]entity.MailMessage, 0, len(s.bySource))

	for _, message := range s.bySource {
		out = append(out, message)
	}

	return out, nil
}

func (s *fakeStore) KnownMailRefs(
	_ context.Context,
	_ string,
	refs []string,
) (map[string]bool, error) {
	known := map[string]bool{}

	for _, ref := range refs {
		if _, found := s.bySource[ref]; found {
			known[ref] = true
		}
	}

	return known, nil
}

func (s *fakeStore) ExpiredMailBodies(
	_ context.Context,
	_ time.Time,
	_ int,
) ([]entity.MailMessage, error) {
	return s.expired, nil
}

func (s *fakeStore) PurgeMailBody(_ context.Context, ref string, at time.Time) (bool, error) {
	for key, message := range s.bySource {
		if message.Ref != ref {
			continue
		}

		message.BodyText = ""
		message.Snippet = ""
		message.ContentPurgedAt = &at
		s.bySource[key] = message

		return true, nil
	}

	return false, nil
}

type fakeCaptures struct {
	created int
	inputs  []captures.CreateInput
}

func (c *fakeCaptures) Create(
	_ context.Context,
	in captures.CreateInput,
) (entity.Capture, bool, error) {
	c.created++
	c.inputs = append(c.inputs, in)

	return entity.Capture{ID: int64(c.created), Ref: "capture-" + strconv.Itoa(c.created)}, true,
		nil
}

type fakeSettings struct{ values map[string]string }

func (s *fakeSettings) Setting(_ context.Context, key string) (string, bool, error) {
	value, found := s.values[key]

	return value, found, nil
}

func (s *fakeSettings) SetSetting(_ context.Context, key, value string) error {
	s.values[key] = value

	return nil
}

func newService(
	t *testing.T,
	mailbox *fakeMailbox,
	store *fakeStore,
	captured *fakeCaptures,
) (*intake.Service, *fakeSettings) {
	t.Helper()

	sealer, err := seal.New("0123456789abcdef0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	settings := &fakeSettings{values: map[string]string{}}

	return intake.New(store, captured, settings, sealer, mailbox, 90*24*time.Hour,
		10<<20), settings
}

func bankWatch() []intake.Watch {
	return []intake.Watch{{Kind: constant.MailWatchSender, Pattern: "bank.example"}}
}

func sampleMail() intake.Mail {
	return intake.Mail{
		Ref:        "gmail-1",
		ThreadRef:  "thread-1",
		MessageID:  "<abc@bank.example>",
		From:       "Bank Alerts <alerts@bank.example>",
		Subject:    "Card purchase",
		Revision:   "100",
		ReceivedAt: time.Unix(1_700_000_000, 0).UTC(),
		Raw:        []byte(rawMail),
	}
}

func newMailbox(mail intake.Mail) *fakeMailbox {
	return &fakeMailbox{
		refs:    []string{mail.Ref},
		fetched: map[string]intake.Mail{mail.Ref: mail},
	}
}

func configure(t *testing.T, service *intake.Service, enabled bool, watches []intake.Watch) {
	t.Helper()

	if _, err := service.Configure(t.Context(), intake.Config{
		Enabled: enabled, Watchlist: watches,
	}); err != nil {
		t.Fatalf("configure: %v", err)
	}
}

func TestPollCapturesWhatTheWatchlistFound(t *testing.T) {
	t.Parallel()

	mailbox := newMailbox(sampleMail())
	store := newStore()
	captured := &fakeCaptures{}

	service, settings := newService(t, mailbox, store, captured)
	configure(t, service, true, bankWatch())

	if settings.values["intake"] == "" {
		t.Fatal("the config was not stored sealed")
	}

	result, err := service.Poll(t.Context(), time.Unix(1_700_000_100, 0).UTC())
	if err != nil {
		t.Fatalf("poll: %v", err)
	}

	if result.Captured != 1 || result.Indexed != 1 || captured.created != 1 {
		t.Fatalf("result = %+v, captured = %d, want one capture", result, captured.created)
	}

	saved := store.inserted[0]

	tests := []struct {
		field string
		got   string
		want  string
	}{
		{"status", saved.Status, constant.MailStatusCaptured},
		{"subject", saved.Subject, "Card purchase"},
		{"from address", saved.FromAddress, "alerts@bank.example"},
		{"from name", saved.FromName, "Bank Alerts"},
		{"message id", saved.MessageIDHeader, "<abc@bank.example>"},
		{"snippet", saved.Snippet, "You spent 18000 at KOPI KENANGAN"},
	}

	for _, test := range tests {
		if test.got != test.want {
			t.Errorf("%s = %q, want %q", test.field, test.got, test.want)
		}
	}

	if saved.CaptureRef == "" {
		t.Error("the row does not name the capture it became")
	}

	if !strings.Contains(saved.BodyText, "KOPI KENANGAN") {
		t.Errorf("body = %q, want the text part", saved.BodyText)
	}
}

func TestTheWatchlistReachesTheProviderQuery(t *testing.T) {
	t.Parallel()

	mailbox := newMailbox(sampleMail())
	service, _ := newService(t, mailbox, newStore(), &fakeCaptures{})

	watches := []intake.Watch{
		{Kind: constant.MailWatchSender, Pattern: " Bank.Example "},
		{Kind: constant.MailWatchSubject, Pattern: "Invoice"},
	}

	configure(t, service, true, watches)

	if _, err := service.Poll(t.Context(), time.Unix(1_700_000_100, 0).UTC()); err != nil {
		t.Fatalf("poll: %v", err)
	}

	want := []intake.Watch{
		{Kind: constant.MailWatchSender, Pattern: "bank.example"},
		{Kind: constant.MailWatchSubject, Pattern: "invoice"},
	}

	if len(mailbox.watches) != len(want) {
		t.Fatalf("watches = %+v, want %+v", mailbox.watches, want)
	}

	for index := range want {
		if mailbox.watches[index] != want[index] {
			t.Fatalf("watch %d = %+v, want %+v", index, mailbox.watches[index], want[index])
		}
	}
}

func TestPollRefusesWhenIntakeIsOff(t *testing.T) {
	t.Parallel()

	service, _ := newService(t, &fakeMailbox{}, newStore(), &fakeCaptures{})

	if _, err := service.Poll(t.Context(), time.Unix(1_700_000_100, 0).UTC()); !errors.Is(
		err, intake.ErrNotConfigured,
	) {
		t.Fatalf("err = %v, want ErrNotConfigured", err)
	}
}

func TestEnablingNeedsAtLeastOneWatch(t *testing.T) {
	t.Parallel()

	service, _ := newService(t, &fakeMailbox{}, newStore(), &fakeCaptures{})

	if _, err := service.Configure(t.Context(), intake.Config{Enabled: true}); !errors.Is(
		err, intake.ErrNoWatchlist,
	) {
		t.Fatalf("err = %v, want ErrNoWatchlist", err)
	}

	if _, err := service.Configure(t.Context(), intake.Config{Enabled: false}); err != nil {
		t.Fatalf("disabling must still be allowed: %v", err)
	}
}

func TestPollIsIdempotentForAKnownMessage(t *testing.T) {
	t.Parallel()

	mailbox := newMailbox(sampleMail())
	store := newStore()
	captured := &fakeCaptures{}

	service, _ := newService(t, mailbox, store, captured)
	configure(t, service, true, bankWatch())

	now := time.Unix(1_700_000_100, 0).UTC()

	if _, err := service.Poll(t.Context(), now); err != nil {
		t.Fatalf("first poll: %v", err)
	}

	result, err := service.Poll(t.Context(), now.Add(time.Minute))
	if err != nil {
		t.Fatalf("second poll: %v", err)
	}

	if result.Unchanged != 1 || captured.created != 1 {
		t.Fatalf("result = %+v, want one unchanged and a single capture", result)
	}
}

func TestPollKeepsAMailWithNoBodyInTheListing(t *testing.T) {
	t.Parallel()

	mail := sampleMail()
	mail.Raw = []byte("From: alerts@bank.example\r\nSubject: Empty\r\n\r\n")
	mail.MessageID = "<empty@bank.example>"
	mail.Subject = "Empty"

	store := newStore()
	captured := &fakeCaptures{}

	service, _ := newService(t, newMailbox(mail), store, captured)
	configure(t, service, true, bankWatch())

	result, err := service.Poll(t.Context(), time.Unix(1_700_000_100, 0).UTC())
	if err != nil {
		t.Fatalf("poll: %v", err)
	}

	if result.Skipped != 1 || captured.created != 0 {
		t.Fatalf("result = %+v, want one skip and no capture", result)
	}

	saved := store.inserted[0]
	if saved.SkipReason != constant.MailSkipNoBody || saved.Subject != "Empty" {
		t.Fatalf("row = %+v, want a no_body skip that still names the mail", saved)
	}
}

func TestPollReadsAnHTMLOnlyMail(t *testing.T) {
	t.Parallel()

	mail := sampleMail()
	mail.Raw = []byte(rawHTML)
	mail.MessageID = "<html@example.com>"
	mail.Subject = "Sale"

	store := newStore()
	captured := &fakeCaptures{}

	service, _ := newService(t, newMailbox(mail), store, captured)
	configure(t, service, true, bankWatch())

	if _, err := service.Poll(t.Context(), time.Unix(1_700_000_100, 0).UTC()); err != nil {
		t.Fatalf("poll: %v", err)
	}

	if captured.created != 1 {
		t.Fatalf("captures = %d, want the HTML body to become a capture", captured.created)
	}

	body := store.inserted[0].BodyText

	if !strings.Contains(body, "Total") || !strings.Contains(body, "25000") {
		t.Fatalf("body = %q, want the words of the HTML part", body)
	}

	if strings.Contains(body, "not words") {
		t.Fatalf("body = %q, a script is not a word", body)
	}
}

func TestPollHandsTheReceiptToTheCapture(t *testing.T) {
	t.Parallel()

	mail := sampleMail()
	mail.Raw = []byte(rawReceipt)
	mail.MessageID = "<receipt@shop.example>"
	mail.Subject = "Your receipt"

	store := newStore()
	captured := &fakeCaptures{}

	service, _ := newService(t, newMailbox(mail), store, captured)
	configure(t, service, true, bankWatch())

	if _, err := service.Poll(t.Context(), time.Unix(1_700_000_100, 0).UTC()); err != nil {
		t.Fatalf("poll: %v", err)
	}

	if len(captured.inputs) != 1 || captured.inputs[0].Artifact == nil {
		t.Fatalf("inputs = %+v, want the PDF as the capture's document", captured.inputs)
	}

	artifact := captured.inputs[0].Artifact
	if artifact.Filename != "receipt.pdf" || artifact.ContentType != "application/pdf" {
		t.Fatalf("artifact = %+v, want the PDF part", artifact)
	}

	if string(artifact.Bytes) != "%PDF-1.4\n" {
		t.Fatalf("bytes = %q, want the decoded attachment", artifact.Bytes)
	}
}

func TestRefreshSupersedesOnANewerRevision(t *testing.T) {
	t.Parallel()

	store := newStore()
	captured := &fakeCaptures{}
	mailbox := newMailbox(sampleMail())

	service, _ := newService(t, mailbox, store, captured)
	configure(t, service, true, bankWatch())

	now := time.Unix(1_700_000_100, 0).UTC()

	if _, err := service.Poll(t.Context(), now); err != nil {
		t.Fatalf("poll: %v", err)
	}

	known, found, err := service.MessageByRef(t.Context(), "ref-gmail-1")
	if err != nil || !found {
		t.Fatalf("known message: found = %v, err = %v", found, err)
	}

	fresher := sampleMail()
	fresher.Revision = "200"
	mailbox.fetched[fresher.Ref] = fresher

	fresh, err := service.Refresh(t.Context(), known.Ref, now.Add(time.Hour))
	if err != nil {
		t.Fatalf("refresh: %v", err)
	}

	if !strings.HasPrefix(fresh.Ref, "ref-") {
		t.Fatalf("fresh = %+v, want a new row", fresh)
	}

	updated := store.bySource["gmail-1"]
	if updated.SupersededBy != fresh.Ref {
		t.Fatalf("superseded_by = %q, want %q", updated.SupersededBy, fresh.Ref)
	}

	if captured.created != 2 {
		t.Fatalf("captures = %d, want a second capture for the new revision", captured.created)
	}
}

func TestRefreshMarksAGoneMessage(t *testing.T) {
	t.Parallel()

	store := newStore()
	mailbox := newMailbox(sampleMail())

	service, _ := newService(t, mailbox, store, &fakeCaptures{})
	configure(t, service, true, bankWatch())

	now := time.Unix(1_700_000_100, 0).UTC()
	if _, err := service.Poll(t.Context(), now); err != nil {
		t.Fatalf("poll: %v", err)
	}

	mailbox.err = intake.ErrGone

	message, err := service.Refresh(t.Context(), "ref-gmail-1", now)
	if err != nil {
		t.Fatalf("refresh: %v", err)
	}

	if message.Status != constant.MailStatusGone {
		t.Fatalf("status = %q, want gone", message.Status)
	}
}

func TestADisabledWatchIsNeitherPolledNorMatched(t *testing.T) {
	t.Parallel()

	off := false
	watches := []intake.Watch{
		{Kind: constant.MailWatchSender, Pattern: "nowhere.example", Enabled: &off},
		{Kind: constant.MailWatchSender, Pattern: "bank.example"},
	}

	mailbox := newMailbox(sampleMail())
	store := newStore()
	captured := &fakeCaptures{}

	service, _ := newService(t, mailbox, store, captured)
	configure(t, service, true, watches)

	if _, err := service.Poll(t.Context(), time.Unix(1_700_000_100, 0).UTC()); err != nil {
		t.Fatalf("poll: %v", err)
	}

	if len(mailbox.watches) != 1 || mailbox.watches[0].Pattern != "bank.example" {
		t.Fatalf("watches sent = %+v, want only the enabled one", mailbox.watches)
	}

	if saved := store.inserted[0]; saved.WatchPattern != "bank.example" {
		t.Fatalf("watch = %q, want the enabled watch", saved.WatchPattern)
	}
}

func TestPollRefusesWhenEveryWatchIsOff(t *testing.T) {
	t.Parallel()

	off := false
	service, _ := newService(t, &fakeMailbox{}, newStore(), &fakeCaptures{})

	if _, err := service.Configure(t.Context(), intake.Config{
		Enabled:   true,
		Watchlist: []intake.Watch{{Kind: constant.MailWatchSender, Pattern: "a@b.c", Enabled: &off}},
	}); !errors.Is(err, intake.ErrNoWatchlist) {
		t.Fatalf("err = %v, want ErrNoWatchlist", err)
	}
}

func TestCaptureTurnsAStoredMailIntoOneAndIsIdempotent(t *testing.T) {
	t.Parallel()

	store := newStore()
	captured := &fakeCaptures{}

	service, _ := newService(t, &fakeMailbox{}, store, captured)

	saved, err := store.InsertMailMessage(t.Context(), entity.MailMessage{
		Source:          constant.MailSourceGmail,
		MessageRef:      "gmail-1",
		MessageIDHeader: "<abc@bank.example>",
		Subject:         "Card purchase",
		BodyText:        "You spent 18000",
		ReceivedAt:      time.Unix(1_700_000_000, 0).UTC(),
		ObservedAt:      time.Unix(1_700_000_000, 0).UTC(),
		Status:          constant.MailStatusSkipped,
	})
	if err != nil {
		t.Fatalf("seed mail: %v", err)
	}

	first, err := service.Capture(t.Context(), saved.Ref, time.Unix(1_700_000_100, 0).UTC())
	if err != nil {
		t.Fatalf("capture: %v", err)
	}

	if first.CaptureRef == "" || first.Status != constant.MailStatusCaptured {
		t.Fatalf("row = %+v, want a captured row", first)
	}

	second, err := service.Capture(t.Context(), saved.Ref, time.Unix(1_700_000_200, 0).UTC())
	if err != nil {
		t.Fatalf("second capture: %v", err)
	}

	if second.CaptureRef != first.CaptureRef || captured.created != 1 {
		t.Fatalf("second capture = %+v, created = %d, want the same one", second, captured.created)
	}
}

func TestCaptureRefusesAMailWithNoWords(t *testing.T) {
	t.Parallel()

	store := newStore()
	service, _ := newService(t, &fakeMailbox{}, store, &fakeCaptures{})

	saved, err := store.InsertMailMessage(t.Context(), entity.MailMessage{
		Source:     constant.MailSourceGmail,
		MessageRef: "gmail-empty",
		Subject:    "",
		ReceivedAt: time.Unix(1_700_000_000, 0).UTC(),
		ObservedAt: time.Unix(1_700_000_000, 0).UTC(),
		Status:     constant.MailStatusSkipped,
	})
	if err != nil {
		t.Fatalf("seed mail: %v", err)
	}

	if _, err := service.Capture(t.Context(), saved.Ref,
		time.Unix(1_700_000_100, 0).UTC()); !errors.Is(err, intake.ErrNothingToCapture) {
		t.Fatalf("err = %v, want ErrNothingToCapture", err)
	}
}

func TestSweepPurgesTheWordsAndKeepsTheRow(t *testing.T) {
	t.Parallel()

	store := newStore()
	store.expired = []entity.MailMessage{{Ref: "ref-gmail-1", MessageRef: "gmail-1"}}
	store.bySource["gmail-1"] = entity.MailMessage{
		Ref: "ref-gmail-1", MessageRef: "gmail-1", BodyText: "words", Snippet: "words",
	}

	service, _ := newService(t, &fakeMailbox{}, store, &fakeCaptures{})

	purged, err := service.Sweep(t.Context(), time.Unix(1_700_000_100, 0).UTC())
	if err != nil {
		t.Fatalf("sweep: %v", err)
	}

	if purged != 1 {
		t.Fatalf("purged = %d, want one", purged)
	}

	if store.bySource["gmail-1"].BodyText != "" {
		t.Fatal("the body survived the sweep")
	}
}
