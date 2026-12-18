package captures

import (
	"context"
	"encoding/json"
	"errors"
	"path/filepath"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type submitExtractor struct {
	report   extraction.Report
	err      error
	submits  int
	artifact extraction.Artifact
}

func (e *submitExtractor) Rail() string { return "snaptojson" }

func (e *submitExtractor) Model() string { return "test-model" }

func (e *submitExtractor) Submit(
	_ context.Context, artifact extraction.Artifact,
) (extraction.Report, error) {
	e.submits++
	e.artifact = artifact

	return e.report, e.err
}

func (e *submitExtractor) Poll(context.Context, string) (extraction.Report, error) {
	return extraction.Report{}, extraction.ErrNoPolling
}

func submitService(t *testing.T, extractor extraction.Extractor) *Service {
	t.Helper()

	ctx := t.Context()

	db, err := sqlite.Open(ctx, sqlite.Config{Path: filepath.Join(t.TempDir(), "captures.db")})
	if err != nil {
		t.Fatalf("open store: %v", err)
	}

	t.Cleanup(func() { _ = db.Close() })

	if err = sqlite.Migrate(ctx, db); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	store := sqlite.NewStore(db)

	secret := []byte("0123456789abcdef")

	sealer, err := seal.New(string(secret))
	if err != nil {
		t.Fatalf("seal: %v", err)
	}

	blobs, err := filestore.New(filepath.Join(t.TempDir(), "artifacts"), secret)
	if err != nil {
		t.Fatalf("filestore: %v", err)
	}

	var provider extraction.Provider
	if extractor != nil {
		provider = extraction.ProviderFunc(func(context.Context) (extraction.Extractor, error) {
			return extractor, nil
		})
	}

	return New(store, nil, sealer, blobs, store, provider, store, clock.System{}, nil)
}

func artifactInput() CreateInput {
	return CreateInput{
		IdempotencyKey: uuid.New(),
		Kind:           constant.CaptureKindImage,
		ReceivedAt:     time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
		Artifact: &extraction.Artifact{
			Filename:    "receipt.jpg",
			ContentType: "image/jpeg",
			Bytes:       []byte("jpeg bytes"),
		},
	}
}

func TestCreateSubmitsInTheRequest(t *testing.T) {
	tests := []struct {
		name        string
		extractor   func(*submitExtractor) extraction.Extractor
		wantSubmits int
		wantStatus  string
		wantDraft   bool
		wantError   bool
	}{
		{
			name: "a completed report lands the draft before the response",
			extractor: func(stub *submitExtractor) extraction.Extractor {
				stub.report = extraction.Report{
					Rail:   stub.Rail(),
					Model:  stub.Model(),
					Status: extraction.StatusCompleted,
					JobRef: "job-1",
					Data:   json.RawMessage(`{"amount_minor":"1250"}`),
					Valid:  true,
				}

				return stub
			},
			wantSubmits: 1,
			wantStatus:  constant.CaptureStatusPending,
			wantDraft:   true,
		},
		{
			name: "a running report leaves the capture for the poll",
			extractor: func(stub *submitExtractor) extraction.Extractor {
				stub.report = extraction.Report{
					Rail:   stub.Rail(),
					Model:  stub.Model(),
					Status: extraction.StatusRunning,
					JobRef: "job-1",
				}

				return stub
			},
			wantSubmits: 1,
			wantStatus:  constant.CaptureStatusExtracting,
		},
		{
			name: "a document the rail refuses stays parked with its error",
			extractor: func(stub *submitExtractor) extraction.Extractor {
				stub.err = errors.New("vendor is down")

				return stub
			},
			wantSubmits: 1,
			wantStatus:  constant.CaptureStatusPending,
			wantError:   true,
		},
		{
			name:        "no rail means the capture is parked for a human",
			extractor:   func(*submitExtractor) extraction.Extractor { return nil },
			wantSubmits: 0,
			wantStatus:  constant.CaptureStatusPending,
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			stub := &submitExtractor{}
			service := submitService(t, testCase.extractor(stub))

			created, ok, err := service.Create(t.Context(), artifactInput())
			if err != nil || !ok {
				t.Fatalf("create: created=%v err=%v", ok, err)
			}

			if stub.submits != testCase.wantSubmits {
				t.Fatalf("submits = %d, want %d", stub.submits, testCase.wantSubmits)
			}

			if created.Status != testCase.wantStatus {
				t.Fatalf("status = %q, want %q", created.Status, testCase.wantStatus)
			}

			if testCase.wantDraft != (created.DraftJSON != "") {
				t.Fatalf("draft_json = %q, want present = %v", created.DraftJSON, testCase.wantDraft)
			}

			if testCase.wantError != (created.ExtractionError != "") {
				t.Fatalf("extraction_error = %q, want present = %v",
					created.ExtractionError, testCase.wantError)
			}
		})
	}
}

func TestCreateDoesNotSubmitTwiceWhenTheWorkerHoldsTheClaim(t *testing.T) {
	ctx := t.Context()
	stub := &submitExtractor{}
	service := submitService(t, stub)

	request := artifactInput()

	capture, ok, err := service.Create(ctx, request)
	if err != nil || !ok {
		t.Fatalf("first create: created=%v err=%v", ok, err)
	}

	if stub.submits != 1 {
		t.Fatalf("submits = %d, want 1", stub.submits)
	}

	replayed, ok, err := service.Create(ctx, request)
	if err != nil {
		t.Fatalf("replayed create: %v", err)
	}

	if ok {
		t.Fatal("a replayed create reported a new capture")
	}

	if replayed.Ref != capture.Ref {
		t.Fatalf("replayed ref = %q, want %q", replayed.Ref, capture.Ref)
	}

	if stub.submits != 1 {
		t.Fatalf("submits after replay = %d, want 1", stub.submits)
	}
}

func TestSubmitNowLeavesAClaimedCaptureToItsHolder(t *testing.T) {
	ctx := t.Context()
	stub := &submitExtractor{}
	service := submitService(t, stub)

	sealed, err := service.sealText(ctx, "coffee")
	if err != nil {
		t.Fatalf("seal: %v", err)
	}

	held, err := service.captures.InsertCapture(ctx, entity.Capture{
		Kind:       constant.CaptureKindManual,
		Status:     constant.CaptureStatusExtracting,
		DedupeKey:  uuid.New(),
		RawText:    sealed,
		ReceivedAt: time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
	})
	if err != nil {
		t.Fatalf("insert capture: %v", err)
	}

	if _, err = service.submitNow(ctx, held); err != nil {
		t.Fatalf("submit now: %v", err)
	}

	if stub.submits != 0 {
		t.Fatalf("submits = %d, want 0 for a capture another process holds", stub.submits)
	}
}

func TestCreateSendsADictatedLineToTheRail(t *testing.T) {
	ctx := t.Context()

	stub := &submitExtractor{
		report: extraction.Report{
			Rail:   "snaptojson",
			Model:  "test-model",
			Status: extraction.StatusCompleted,
			JobRef: "job-1",
			Data:   json.RawMessage(`{"amount_minor":"25000"}`),
			Valid:  true,
		},
	}

	service := submitService(t, stub)

	const line = "25k coffee at the corner shop"

	created, ok, err := service.Create(ctx, CreateInput{
		IdempotencyKey: uuid.New(),
		Kind:           constant.CaptureKindManual,
		RawText:        line,
		ReceivedAt:     time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
	})
	if err != nil || !ok {
		t.Fatalf("create: created=%v err=%v", ok, err)
	}

	if stub.submits != 1 {
		t.Fatalf("submits = %d, want 1", stub.submits)
	}

	if stub.artifact.Filename != "dictation.txt" || string(stub.artifact.Bytes) != line {
		t.Fatalf("artifact = %q %q, want the sentence under dictation.txt",
			stub.artifact.Filename, string(stub.artifact.Bytes))
	}

	if created.DraftJSON == "" {
		t.Fatal("the dictated line landed no draft")
	}
}
