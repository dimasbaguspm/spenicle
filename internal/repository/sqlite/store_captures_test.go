package sqlite_test

import (
	"errors"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func seedCapture(t *testing.T, store *sqlite.Store, status string) entity.Capture {
	t.Helper()

	capture, err := store.InsertCapture(t.Context(), entity.Capture{
		Kind:       constant.CaptureKindManual,
		Status:     status,
		DedupeKey:  uuid.New(),
		RawText:    "coffee",
		ReceivedAt: time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
	})
	if err != nil {
		t.Fatalf("insert capture: %v", err)
	}

	return capture
}

func approvalEntry(t *testing.T, asset, expense entity.Account, currency string) entity.Entry {
	t.Helper()

	entry := entity.Entry{
		OccurredOn: time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
		Currency:   currency,
		Source:     constant.EntrySourceManual,
		Postings: []entity.Posting{
			{
				AccountRef:      expense.Ref,
				AmountMinor:     25_000,
				BaseAmountMinor: 25_000,
				FXRate:          "1",
				FXSource:        constant.FXSourceIdentity,
			},
			{
				AccountRef:      asset.Ref,
				AmountMinor:     -25_000,
				BaseAmountMinor: -25_000,
				FXRate:          "1",
				FXSource:        constant.FXSourceIdentity,
			},
		},
	}
	if err := entity.CheckZeroSum(entry.Postings); err != nil {
		t.Fatalf("unbalanced test entry: %v", err)
	}

	return entry
}

func countRows(t *testing.T, store *sqlite.Store, query string, args ...any) int {
	t.Helper()

	var count int
	if err := store.DB().QueryRowContext(t.Context(), query, args...).Scan(&count); err != nil {
		t.Fatalf("count rows: %v", err)
	}

	return count
}

func assertUnapproved(t *testing.T, store *sqlite.Store, err error) {
	t.Helper()

	if !errors.Is(err, entity.ErrCaptureResolved) {
		t.Fatalf("err = %v, want capture_resolved", err)
	}
	if got := countRows(t, store, `SELECT COUNT(*) FROM entries`); got != 0 {
		t.Fatalf("entries = %d, want 0", got)
	}
}

func assertApproved(
	t *testing.T,
	store *sqlite.Store,
	capture entity.Capture,
	saved entity.Entry,
	err error,
) {
	t.Helper()

	if err != nil {
		t.Fatalf("approve: %v", err)
	}
	if saved.ID == 0 || saved.Ref == "" {
		t.Fatal("the approved entry was not returned with an id and ref")
	}

	stored, found, err := store.CaptureByRef(t.Context(), capture.Ref)
	if err != nil || !found {
		t.Fatalf("read capture: found=%v err=%v", found, err)
	}
	if stored.Status != constant.CaptureStatusApproved {
		t.Fatalf("status = %q, want approved", stored.Status)
	}
	if stored.ResolvedEntryRef != saved.Ref {
		t.Fatalf("resolved_entry_ref = %q, want %q", stored.ResolvedEntryRef, saved.Ref)
	}
	if got := countRows(t, store, `SELECT COUNT(*) FROM entries`); got != 1 {
		t.Fatalf("entries = %d, want 1", got)
	}
}

func TestListCapturesFiltersByAStatusList(t *testing.T) {
	store := newStore(t)
	pending := seedCapture(t, store, constant.CaptureStatusPending)
	seedCapture(t, store, constant.CaptureStatusApproved)
	failed := seedCapture(t, store, constant.CaptureStatusFailed)

	rows, err := store.ListCaptures(t.Context(), entity.CaptureFilter{
		Statuses: []string{constant.CaptureStatusPending, constant.CaptureStatusFailed},
		Limit:    10,
	})
	if err != nil {
		t.Fatalf("list captures: %v", err)
	}

	if len(rows) != 2 || rows[0].Ref != failed.Ref || rows[1].Ref != pending.Ref {
		t.Fatalf("rows = %v, want failed then pending", rows)
	}
}

func TestApproveCaptureStatuses(t *testing.T) {
	tests := []struct {
		name      string
		status    string
		wantEntry bool
	}{
		{name: "pending", status: constant.CaptureStatusPending, wantEntry: true},
		{name: "failed", status: constant.CaptureStatusFailed, wantEntry: true},
		{name: "extracting", status: constant.CaptureStatusExtracting, wantEntry: true},
		{name: "approved", status: constant.CaptureStatusApproved, wantEntry: false},
		{name: "rejected", status: constant.CaptureStatusRejected, wantEntry: false},
		{name: "duplicate", status: constant.CaptureStatusDuplicate, wantEntry: false},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			store := newStore(t)
			asset, expense := baseline(t, store)
			capture := seedCapture(t, store, tc.status)
			entry := approvalEntry(t, asset, expense, "IDR")

			saved, err := store.Approve(t.Context(), capture, entry)
			if !tc.wantEntry {
				assertUnapproved(t, store, err)

				return
			}

			assertApproved(t, store, capture, saved, err)
		})
	}
}

func TestApproveCaptureRollsBackAfterInsert(t *testing.T) {
	store := newStore(t)
	asset, expense := baseline(t, store)
	capture := seedCapture(t, store, constant.CaptureStatusFailed)

	_, err := store.Approve(t.Context(), capture, approvalEntry(t, asset, expense, "NOT-A-CURRENCY"))
	if err == nil {
		t.Fatal("an invalid audit payload must fail the approval")
	}

	if got := countRows(t, store, `SELECT COUNT(*) FROM entries`); got != 0 {
		t.Fatalf("entries = %d, want 0 after rollback", got)
	}
	if got := countRows(t, store,
		`SELECT COUNT(*) FROM audit_log WHERE entity_kind = ?`, constant.AuditEntityEntry); got != 0 {
		t.Fatalf("entry audit rows = %d, want 0 after rollback", got)
	}

	stored, found, err := store.CaptureByRef(t.Context(), capture.Ref)
	if err != nil || !found {
		t.Fatalf("read capture: found=%v err=%v", found, err)
	}
	if stored.Status != constant.CaptureStatusFailed {
		t.Fatalf("status = %q, want failed", stored.Status)
	}
	if stored.ResolvedEntryRef != "" {
		t.Fatalf("resolved_entry_ref = %q, want empty", stored.ResolvedEntryRef)
	}
}

func TestUpdateCaptureIfUnresolved(t *testing.T) {
	tests := []struct {
		name       string
		status     string
		wantStatus string
		wantErr    bool
	}{
		{name: "pending", status: constant.CaptureStatusPending, wantStatus: constant.CaptureStatusPending},
		{name: "failed", status: constant.CaptureStatusFailed, wantStatus: constant.CaptureStatusPending},
		{name: "extracting", status: constant.CaptureStatusExtracting, wantStatus: constant.CaptureStatusPending},
		{name: "approved", status: constant.CaptureStatusApproved, wantStatus: constant.CaptureStatusApproved, wantErr: true},
		{name: "rejected", status: constant.CaptureStatusRejected, wantStatus: constant.CaptureStatusRejected, wantErr: true},
		{name: "duplicate", status: constant.CaptureStatusDuplicate, wantStatus: constant.CaptureStatusDuplicate, wantErr: true},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			store := newStore(t)
			capture := seedCapture(t, store, tc.status)
			capture.JobRef = "job-1"
			capture.Status = constant.CaptureStatusPending

			_, err := store.UpdateCaptureIfUnresolved(t.Context(), capture)
			if tc.wantErr {
				if !errors.Is(err, entity.ErrCaptureResolved) {
					t.Fatalf("err = %v, want capture_resolved", err)
				}
			} else if err != nil {
				t.Fatalf("update: %v", err)
			}

			stored, found, err := store.CaptureByRef(t.Context(), capture.Ref)
			if err != nil || !found {
				t.Fatalf("read capture: found=%v err=%v", found, err)
			}
			if stored.Status != tc.wantStatus {
				t.Fatalf("status = %q, want %q", stored.Status, tc.wantStatus)
			}
		})
	}
}

func TestCapturePayloadsFollowTheCapture(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()

	capture, insertErr := store.InsertCapture(ctx, entity.Capture{
		Kind:           constant.CaptureKindManual,
		Status:         constant.CaptureStatusPending,
		IdempotencyKey: "client-1",
		DedupeKey:      uuid.New(),
		RawText:        "coffee 25k",
		DraftJSON:      `{"note":"coffee"}`,
		ReceivedAt:     time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
	})
	if insertErr != nil {
		t.Fatalf("insert capture: %v", insertErr)
	}

	reads := []struct {
		name string
		read func() (entity.Capture, bool, error)
	}{
		{name: "by ref", read: func() (entity.Capture, bool, error) {
			return store.CaptureByRef(ctx, capture.Ref)
		}},
		{name: "by client id", read: func() (entity.Capture, bool, error) {
			return store.CaptureByIdempotencyKey(ctx, capture.IdempotencyKey)
		}},
		{name: "by dedupe key", read: func() (entity.Capture, bool, error) {
			return store.CaptureByDedupeKey(ctx, capture.DedupeKey)
		}},
	}

	for _, read := range reads {
		t.Run(read.name, func(t *testing.T) {
			stored := requirePayloadCapture(t, read.read)
			assertCapturePayload(t, stored, "coffee 25k", `{"note":"coffee"}`)
		})
	}

	capture.DraftJSON = `{"note":"tea"}`
	capture.ExtractionError = "vendor timeout"
	if _, err := store.UpdateCaptureIfUnresolved(ctx, capture); err != nil {
		t.Fatalf("update capture: %v", err)
	}

	updated := requirePayloadCapture(t, func() (entity.Capture, bool, error) {
		return store.CaptureByRef(ctx, capture.Ref)
	})
	assertCapturePayload(t, updated, "coffee 25k", `{"note":"tea"}`)
	if updated.ExtractionError != "vendor timeout" {
		t.Fatalf("extraction_error = %q, want vendor timeout", updated.ExtractionError)
	}
	if got := countRows(t, store, `SELECT COUNT(*) FROM capture_payloads`); got != 1 {
		t.Fatalf("capture payload rows = %d, want 1", got)
	}
}

func TestUpdateCaptureStatusLeavesPayloadAlone(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()

	capture, err := store.InsertCapture(ctx, entity.Capture{
		Kind:           constant.CaptureKindShare,
		Status:         constant.CaptureStatusExtracting,
		IdempotencyKey: "status-only",
		DedupeKey:      uuid.New(),
		RawText:        "coffee 25k",
		DraftJSON:      `{"note":"coffee"}`,
		ReceivedAt:     time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
	})
	if err != nil {
		t.Fatalf("insert capture: %v", err)
	}

	if _, err := store.DB().ExecContext(ctx,
		`UPDATE capture_payloads SET draft_json = ? WHERE capture_ref = ?`,
		`{"note":"kept"}`, capture.Ref); err != nil {
		t.Fatalf("seed payload: %v", err)
	}

	capture.Status = constant.CaptureStatusPending
	capture.DraftJSON = ""
	capture.ExtractionError = ""
	if _, err := store.UpdateCapture(ctx, capture); err != nil {
		t.Fatalf("update capture: %v", err)
	}

	updated := requirePayloadCapture(t, func() (entity.Capture, bool, error) {
		return store.CaptureByRef(ctx, capture.Ref)
	})
	assertCapturePayload(t, updated, "coffee 25k", `{"note":"kept"}`)
}

func requirePayloadCapture(t *testing.T, read func() (entity.Capture, bool, error)) entity.Capture {
	t.Helper()

	stored, found, err := read()
	if err != nil || !found {
		t.Fatalf("read capture: found=%v err=%v", found, err)
	}
	return stored
}

func assertCapturePayload(t *testing.T, stored entity.Capture, rawText, draftJSON string) {
	t.Helper()

	if stored.RawText != rawText || stored.DraftJSON != draftJSON {
		t.Fatalf("payload = %q / %q, want %q / %q", stored.RawText, stored.DraftJSON, rawText, draftJSON)
	}
}

func TestInsertCaptureMapsUniquenessToDuplicate(t *testing.T) {
	tests := []struct {
		name     string
		conflict func(*entity.Capture)
	}{
		{name: "client id", conflict: func(*entity.Capture) {}},
		{name: "dedupe key", conflict: func(second *entity.Capture) {
			second.IdempotencyKey = "client-2"
		}},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			store := newStore(t)
			ctx := t.Context()

			first := entity.Capture{
				Kind:           constant.CaptureKindManual,
				Status:         constant.CaptureStatusPending,
				IdempotencyKey: "client-1",
				DedupeKey:      uuid.New(),
				ReceivedAt:     time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
			}
			if _, err := store.InsertCapture(ctx, first); err != nil {
				t.Fatalf("first insert: %v", err)
			}

			second := first
			second.Ref = ""
			tc.conflict(&second)
			if _, err := store.InsertCapture(ctx, second); !errors.Is(err, entity.ErrDuplicate) {
				t.Fatalf("error = %v, want duplicate", err)
			}

			if got := countRows(t, store, `SELECT COUNT(*) FROM captures`); got != 1 {
				t.Fatalf("captures = %d, want 1", got)
			}
			if got := countRows(t, store, `SELECT COUNT(*) FROM capture_payloads`); got != 1 {
				t.Fatalf("capture payloads = %d, want 1", got)
			}
		})
	}
}

func TestClaimExtraction(t *testing.T) {
	tests := []struct {
		name      string
		status    string
		jobRef    string
		unknown   bool
		wantClaim bool
		wantStat  string
	}{
		{
			name:      "takes a pending capture and stamps it extracting",
			status:    constant.CaptureStatusPending,
			wantClaim: true,
			wantStat:  constant.CaptureStatusExtracting,
		},
		{
			name:     "refuses a capture the rail already accepted",
			status:   constant.CaptureStatusPending,
			jobRef:   "job-1",
			wantStat: constant.CaptureStatusPending,
		},
		{
			name:     "refuses a capture a human already resolved",
			status:   constant.CaptureStatusApproved,
			wantStat: constant.CaptureStatusApproved,
		},
		{
			name:    "reports a ref the table does not carry",
			status:  constant.CaptureStatusPending,
			unknown: true,
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			store := newStore(t)
			capture := seedCapture(t, store, testCase.status)
			ref := seedJobRef(t, store, capture, testCase.jobRef)

			if testCase.unknown {
				ref = uuid.New()
			}

			claimExtraction(t, store, ref, capture, testCase)
		})
	}
}

func seedJobRef(t *testing.T, store *sqlite.Store, capture entity.Capture, jobRef string) string {
	t.Helper()

	if jobRef == "" {
		return capture.Ref
	}

	capture.JobRef = jobRef
	if _, err := store.UpdateCapture(t.Context(), capture); err != nil {
		t.Fatalf("set job ref: %v", err)
	}

	return capture.Ref
}

func TestClaimExtractionTwiceLetsOneProcessIn(t *testing.T) {
	store := newStore(t)
	capture := seedCapture(t, store, constant.CaptureStatusPending)

	_, first, err := store.ClaimExtraction(t.Context(), capture.Ref)
	if err != nil || !first {
		t.Fatalf("first claim: claimed=%v err=%v", first, err)
	}

	_, second, err := store.ClaimExtraction(t.Context(), capture.Ref)
	if err != nil {
		t.Fatalf("second claim: %v", err)
	}

	if second {
		t.Fatal("a second process claimed a capture the first one already holds")
	}
}

func claimExtraction(
	t *testing.T,
	store *sqlite.Store,
	ref string,
	capture entity.Capture,
	testCase struct {
		name      string
		status    string
		jobRef    string
		unknown   bool
		wantClaim bool
		wantStat  string
	},
) {
	t.Helper()

	claimed, ok, err := store.ClaimExtraction(t.Context(), ref)
	if err != nil {
		t.Fatalf("claim: %v", err)
	}

	if ok != testCase.wantClaim {
		t.Fatalf("claimed = %v, want %v", ok, testCase.wantClaim)
	}

	if testCase.unknown {
		if claimed.Ref != "" {
			t.Fatalf("claim of an unknown ref returned %q", claimed.Ref)
		}

		return
	}

	stored, found, err := store.CaptureByRef(t.Context(), capture.Ref)
	if err != nil || !found {
		t.Fatalf("read capture: found=%v err=%v", found, err)
	}

	if stored.Status != testCase.wantStat {
		t.Fatalf("status = %q, want %q", stored.Status, testCase.wantStat)
	}
}

func TestClaimExtractionsRetriesAClaimThatOutlivedTheWindow(t *testing.T) {
	tests := []struct {
		name   string
		status string
		jobRef string
		age    time.Duration
		want   int
	}{
		{
			name:   "a claim whose holder died comes back to the sweep",
			status: constant.CaptureStatusExtracting,
			age:    2 * constant.ExtractionClaimStale,
			want:   1,
		},
		{
			name:   "a fresh claim is left to its holder",
			status: constant.CaptureStatusExtracting,
			age:    time.Minute,
		},
		{
			name:   "a capture the rail already accepted is never resubmitted",
			status: constant.CaptureStatusExtracting,
			jobRef: "job-1",
			age:    2 * constant.ExtractionClaimStale,
		},
		{
			name:   "a resolved capture waits for a human, not the rail",
			status: constant.CaptureStatusApproved,
			age:    2 * constant.ExtractionClaimStale,
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			store := newStore(t)
			ctx := t.Context()

			capture, err := store.InsertCapture(ctx, entity.Capture{
				Kind:       constant.CaptureKindManual,
				Status:     testCase.status,
				DedupeKey:  uuid.New(),
				JobRef:     testCase.jobRef,
				ReceivedAt: time.Now().UTC().Add(-testCase.age),
			})
			if err != nil {
				t.Fatalf("insert capture: %v", err)
			}

			if _, err = store.InsertArtifact(ctx, entity.Artifact{
				CaptureRef:  capture.Ref,
				SHA256:      uuid.New(),
				ContentType: "image/jpeg",
				Filename:    "receipt.jpg",
				CreatedAt:   time.Now().UTC(),
			}); err != nil {
				t.Fatalf("insert artifact: %v", err)
			}

			claimed, err := store.ClaimExtractions(ctx, 5)
			if err != nil {
				t.Fatalf("claim: %v", err)
			}

			if len(claimed) != testCase.want {
				t.Fatalf("claimed %d captures, want %d", len(claimed), testCase.want)
			}
		})
	}
}

func TestClaimExtractionsTakesACaptureWithNoDocument(t *testing.T) {
	tests := []struct {
		name    string
		rawText string
		want    int
	}{
		{name: "a dictated line is claimed without an artifact", rawText: "coffee 25k", want: 1},
		{name: "a capture with nothing to read is left for a human"},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			store := newStore(t)
			ctx := t.Context()

			if _, err := store.InsertCapture(ctx, entity.Capture{
				Kind:       constant.CaptureKindManual,
				Status:     constant.CaptureStatusPending,
				DedupeKey:  uuid.New(),
				RawText:    testCase.rawText,
				ReceivedAt: time.Now().UTC(),
			}); err != nil {
				t.Fatalf("insert capture: %v", err)
			}

			claimed, err := store.ClaimExtractions(ctx, 5)
			if err != nil {
				t.Fatalf("claim: %v", err)
			}

			if len(claimed) != testCase.want {
				t.Fatalf("claimed %d captures, want %d", len(claimed), testCase.want)
			}
		})
	}
}

func TestAnyExtractingOnRail(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()

	pending := seedCapture(t, store, constant.CaptureStatusPending)
	pending.ExtractionRail = "snaptojson"
	if _, err := store.UpdateCapture(ctx, pending); err != nil {
		t.Fatalf("set pending rail: %v", err)
	}

	extracting := seedCapture(t, store, constant.CaptureStatusExtracting)
	extracting.ExtractionRail = "snaptojson"
	extracting.JobRef = "job-1"
	if _, err := store.UpdateCapture(ctx, extracting); err != nil {
		t.Fatalf("set extracting rail: %v", err)
	}

	busy, err := store.AnyExtractingOnRail(ctx, "snaptojson")
	if err != nil || !busy {
		t.Fatalf("snaptojson busy = %v err = %v, want true", busy, err)
	}

	busy, err = store.AnyExtractingOnRail(ctx, "openai")
	if err != nil || busy {
		t.Fatalf("openai busy = %v err = %v, want false", busy, err)
	}
}
