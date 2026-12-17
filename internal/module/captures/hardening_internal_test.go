package captures

import (
	"context"
	"errors"
	"io"
	"path/filepath"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type flakyBlobStore struct {
	inner *filestore.Store
	fail  bool
}

func (s *flakyBlobStore) Put(ctx context.Context, artifact extraction.Artifact) (filestore.Record, error) {
	if s.fail {
		return filestore.Record{}, errors.New("disk full")
	}

	return s.inner.Put(ctx, artifact)
}

func (s *flakyBlobStore) Open(ctx context.Context, sha string) (io.ReadCloser, error) {
	return s.inner.Open(ctx, sha)
}

func TestFailedArtifactWriteLeavesNoCaptureAndRetryHeals(t *testing.T) {
	ctx := t.Context()
	dir := t.TempDir()
	db, err := sqlite.Open(ctx, sqlite.Config{Path: filepath.Join(dir, "captures.db")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if err = sqlite.Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}

	store := sqlite.NewStore(db)
	secret := []byte("0123456789abcdef")
	sealer, err := seal.New(string(secret))
	if err != nil {
		t.Fatal(err)
	}
	inner, err := filestore.New(filepath.Join(dir, "artifacts"), secret)
	if err != nil {
		t.Fatal(err)
	}
	blobs := &flakyBlobStore{inner: inner, fail: true}
	service := New(store, nil, sealer, blobs, store, nil, store, clock.System{}, nil)

	input := CreateInput{
		IdempotencyKey: "capture-artifact-retry",
		Kind:           "image",
		ReceivedAt:     time.Date(2026, 2, 14, 0, 0, 0, 0, time.UTC),
		Artifact: &extraction.Artifact{
			Filename:    "receipt.jpg",
			ContentType: "image/jpeg",
			Bytes:       []byte("receipt bytes"),
		},
	}

	if _, _, createErr := service.Create(ctx, input); createErr == nil {
		t.Fatal("first create must fail when the blob store fails")
	}

	if _, found, readErr := store.CaptureByIdempotencyKey(ctx, input.IdempotencyKey); readErr != nil || found {
		t.Fatalf("failed create left a capture row: found=%v err=%v", found, readErr)
	}

	blobs.fail = false

	capture, created, err := service.Create(ctx, input)
	if err != nil || !created {
		t.Fatalf("retry create: created=%v err=%v", created, err)
	}

	if _, found, artifactErr := store.ArtifactByCaptureRef(ctx, capture.Ref); artifactErr != nil || !found {
		t.Fatalf("capture artifact missing after retry: found=%v err=%v", found, artifactErr)
	}
}
