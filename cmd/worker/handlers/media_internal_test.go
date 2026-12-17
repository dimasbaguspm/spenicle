package handlers

import (
	"context"
	"errors"
	"log/slog"
	"path/filepath"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func discardLogger() *logging.Logger {
	return logging.From(slog.New(slog.DiscardHandler), telemetry.ComponentWorker)
}

func newMediaStores(t *testing.T) (*sqlite.Store, *filestore.Store) {
	t.Helper()
	ctx := t.Context()
	dir := t.TempDir()
	db, err := sqlite.Open(ctx, sqlite.Config{Path: filepath.Join(dir, "media.db")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if err = sqlite.Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	files, err := filestore.New(filepath.Join(dir, "artifacts"), []byte(testSecret))
	if err != nil {
		t.Fatal(err)
	}
	return sqlite.NewStore(db), files
}

func TestArtifactGCKeepsASharedBlobUntilTheLastCaptureIsGone(t *testing.T) {
	ctx := t.Context()
	store, files := newMediaStores(t)
	record := putSoakBlob(t, files, "receipt.jpg", "image/jpeg", "same receipt bytes")

	old := time.Now().UTC().Add(-48 * time.Hour)
	first := seedCaptureArtifact(t, store, record, constant.CaptureStatusRejected, old)
	second := seedCaptureArtifact(t, store, record, constant.CaptureStatusPending, old)

	now := time.Now().UTC()
	runner := &Runner{
		artifacts: store, imports: store, files: files, retention: time.Hour, logger: discardLogger(),
	}
	runner.collect(ctx, now)

	body, openErr := files.Open(ctx, record.SHA256)
	if openErr != nil {
		t.Fatalf("first rejected capture deleted the shared blob: %v", openErr)
	}
	_ = body.Close()

	firstRow, _, err := store.ArtifactByCaptureRef(ctx, first.Ref)
	if err != nil || firstRow.DeletedAt == nil {
		t.Fatalf("first artifact row = %+v err=%v, want deleted", firstRow, err)
	}

	markRejected(t, store, second.Ref)
	runner.collect(ctx, now)

	if _, openErr := files.Open(ctx, record.SHA256); !errors.Is(openErr, filestore.ErrNotFound) {
		t.Fatalf("last rejected capture left the blob on disk: %v", openErr)
	}
}

func putSoakBlob(
	t *testing.T,
	files *filestore.Store,
	filename, contentType, body string,
) filestore.Record {
	t.Helper()

	record, err := files.Put(t.Context(), extraction.Artifact{
		Filename: filename, ContentType: contentType, Bytes: []byte(body),
	})
	if err != nil {
		t.Fatal(err)
	}

	return record
}

func seedCaptureArtifact(
	t *testing.T,
	store *sqlite.Store,
	record filestore.Record,
	status string,
	at time.Time,
) entity.Capture {
	t.Helper()

	ctx := t.Context()
	capture, err := store.InsertCapture(ctx, entity.Capture{
		Kind: constant.CaptureKindImage, Status: status,
		DedupeKey: uuid.New(), ReceivedAt: at,
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, insertErr := store.InsertArtifact(ctx, entity.Artifact{
		CaptureRef: capture.Ref, SHA256: record.SHA256, ContentType: record.ContentType,
		Filename: record.Filename, PlainBytes: record.PlainBytes, StoredBytes: record.StoredBytes,
		CreatedAt: at,
	}); insertErr != nil {
		t.Fatal(insertErr)
	}

	return capture
}

func markRejected(t *testing.T, store *sqlite.Store, ref string) {
	t.Helper()

	ctx := t.Context()
	held, found, err := store.CaptureByRef(ctx, ref)
	if err != nil || !found {
		t.Fatal(err)
	}
	held.Status = constant.CaptureStatusRejected
	if _, updateErr := store.UpdateCapture(ctx, held); updateErr != nil {
		t.Fatal(updateErr)
	}
}

func TestImportGCKeepsAStatementBlobSharedWithAnotherBatch(t *testing.T) {
	ctx := t.Context()
	store, files := newMediaStores(t)
	record, err := files.Put(ctx, extraction.Artifact{
		Filename: "statement.csv", ContentType: "text/csv", Bytes: []byte("occurred_on,amount_minor,description\n"),
	})
	if err != nil {
		t.Fatal(err)
	}

	old := time.Now().UTC().Add(-48 * time.Hour)
	if _, err := store.InsertImportBatch(ctx, entity.ImportBatch{
		IdempotencyKey: "expired-draft", FileHash: record.SHA256, Filename: "statement.csv",
		Status: constant.ImportStatusDraft, Currency: "IDR", CreatedAt: old, ExpiresAt: old,
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := store.InsertImportBatch(ctx, entity.ImportBatch{
		IdempotencyKey: "kept-evidence", FileHash: record.SHA256, Filename: "statement.csv",
		Status: constant.ImportStatusCommitted, Currency: "IDR", CreatedAt: old, ExpiresAt: old,
	}); err != nil {
		t.Fatal(err)
	}

	runner := &Runner{imports: store, files: files, logger: discardLogger()}
	runner.collectImports(ctx, time.Now().UTC())

	body, openErr := files.Open(ctx, record.SHA256)
	if openErr != nil {
		t.Fatalf("expired draft deleted a statement blob still used by a committed batch: %v", openErr)
	}
	_ = body.Close()
}

type failingPartFiles struct{ err error }

func (f *failingPartFiles) Remove(context.Context, string) error {
	if f.err == nil {
		return nil
	}

	err := f.err
	f.err = nil

	return err
}

func TestDropUploadKeepsTheUploadRowWhenThePartCannotBeRemoved(t *testing.T) {
	ctx := t.Context()
	store, _ := newMediaStores(t)
	now := time.Now().UTC()
	upload, err := store.InsertImportUpload(ctx, entity.ImportUpload{
		IdempotencyKey: "stuck-upload", Filename: "s.csv", ChunkTotal: 1,
		Status: constant.ImportUploadStatusOpen, CreatedAt: now, UpdatedAt: now,
	})
	if err != nil {
		t.Fatal(err)
	}

	parts := &failingPartFiles{err: errors.New("permission denied")}
	runner := &Runner{imports: store, parts: parts, logger: discardLogger()}

	if err := runner.dropUpload(ctx, upload); err == nil {
		t.Fatal("dropUpload must report a failed part removal")
	}
	if _, found, err := store.ImportUploadByRef(ctx, upload.Ref); err != nil || !found {
		t.Fatalf("failed part removal dropped the upload row before the file was gone: found=%v err=%v",
			found, err)
	}

	if err := runner.dropUpload(ctx, upload); err != nil {
		t.Fatal(err)
	}
	if _, found, err := store.ImportUploadByRef(ctx, upload.Ref); err != nil || found {
		t.Fatalf("retry did not drop the upload row: found=%v err=%v", found, err)
	}
}
