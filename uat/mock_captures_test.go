package uat_test

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/snaptojson"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func newCaptures(t *testing.T, endpoint string) (*captures.Service, *sqlite.Store) {
	t.Helper()

	ctx := t.Context()

	dir := t.TempDir()

	store, err := sqlite.New(ctx, sqlite.Config{Path: filepath.Join(dir, "uat.db")})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	t.Cleanup(func() { _ = store.Close(context.WithoutCancel(ctx)) })

	if migrateErr := sqlite.Migrate(ctx, store.DB()); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	sealer, err := seal.New("0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	extractor, err := snaptojson.New(endpoint, mockKey, mockSchemaID, 10*time.Second, 0)
	if err != nil {
		t.Fatalf("extractor: %v", err)
	}

	clockSystem := clock.System{}
	ledgerService := ledger.New(store, store, store, fixedCurrency{code: "IDR"}, nil, clockSystem, nil)

	artifacts, err := filestore.New(filepath.Join(dir, "artifacts"), []byte("0123456789abcdef"))
	if err != nil {
		t.Fatalf("filestore: %v", err)
	}

	provider := extraction.ProviderFunc(func(context.Context) (extraction.Extractor, error) {
		return extractor, nil
	})

	return captures.New(store, ledgerService, sealer, artifacts, store, provider, store,
		clockSystem, nil), store
}

type fixedCurrency struct{ code string }

func (f fixedCurrency) BaseCurrency(context.Context) (string, error) { return f.code, nil }

// submittedCapture stores a document and lets the request submit it: the rail's answer is
// already on the row by the time Create returns.
func submittedCapture(t *testing.T, service *captures.Service) entity.Capture {
	t.Helper()

	capture, created, err := service.Create(t.Context(), captures.CreateInput{
		Kind: constant.CaptureKindImage,
		Artifact: &extraction.Artifact{
			Filename:    "receipt.jpg",
			ContentType: "image/jpeg",
			Bytes:       []byte("not really a jpeg"),
		},
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}

	if !created {
		t.Fatal("first submit must be a create")
	}

	if capture.Status != constant.CaptureStatusExtracting {
		t.Fatalf("status = %q, want extracting out of the request", capture.Status)
	}

	if capture.JobRef == "" {
		t.Fatal("the request that stored the document stores the vendor's job_ref")
	}

	if capture.DraftJSON != "" {
		t.Fatalf("draft_json = %q, want none while the vendor still runs", capture.DraftJSON)
	}

	return capture
}

func TestMockVendorReadsTheCaptureInTheRequest(t *testing.T) {
	service, store := newCaptures(t, requireMock(t)+mockSnaps)
	ctx := t.Context()

	capture := submittedCapture(t, service)

	running, found, err := store.CaptureByRef(ctx, capture.Ref)
	if err != nil || !found {
		t.Fatalf("read back: found=%v err=%v", found, err)
	}

	if running.Status != constant.CaptureStatusExtracting {
		t.Fatalf("status = %q, want extracting while the vendor runs", running.Status)
	}

	if running.JobRef == "" {
		t.Fatal("a submitted capture stores the vendor's job_ref")
	}

	// the sweep has nothing left to submit: the request already claimed the row
	swept, err := service.SubmitPending(ctx, 5)
	if err != nil {
		t.Fatalf("sweep: %v", err)
	}

	if swept.Submitted != 0 {
		t.Fatalf("swept = %d, want 0 for a capture the request already sent", swept.Submitted)
	}
}

func TestMockVendorSettlesASubmittedCapture(t *testing.T) {
	service, _ := newCaptures(t, requireMock(t)+mockSnaps)
	ctx := t.Context()

	capture := submittedCapture(t, service)

	polled, err := service.PollExtracting(ctx, 5)
	if err != nil {
		t.Fatalf("poll: %v", err)
	}

	if polled.Settled != 1 {
		t.Fatalf("settled = %d, want 1", polled.Settled)
	}

	// the service opens the draft; the store keeps it sealed
	resolved, err := service.Retry(ctx, capture.Ref)
	if err != nil {
		t.Fatalf("read back: %v", err)
	}

	if resolved.Status != constant.CaptureStatusPending {
		t.Fatalf("status = %q, want pending once the snap is COMPLETED", resolved.Status)
	}

	if !strings.Contains(resolved.DraftJSON, "KOPI KENANGAN") {
		t.Fatalf("draft = %q, want the vendor's fields unsealed", resolved.DraftJSON)
	}

	if resolved.JobRef == "" {
		t.Fatal("the settled capture keeps the job_ref the rail gave it")
	}
}

func TestMockVendorRefusesAReadBackWithoutAJobRef(t *testing.T) {
	service, _ := newCaptures(t, requireMock(t)+mockSnaps)

	ctx := t.Context()

	capture, _, err := service.Create(ctx, captures.CreateInput{
		Kind: constant.CaptureKindManual,
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}

	if capture.JobRef != "" {
		t.Fatalf("a capture with nothing to read must not get a job_ref, got %q", capture.JobRef)
	}

	if _, err := service.Retry(ctx, capture.Ref); !errors.Is(err, entity.ErrInvalidState) {
		t.Fatalf("err = %v, want invalid state", err)
	}
}
