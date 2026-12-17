package imports_test

import (
	"bytes"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/module/imports"
)

func TestSameStatementUnderASecondKeyPostsItsOwnRows(t *testing.T) {
	h := newHarness(t, imports.Options{MaxRows: 10, CommitChunk: 2})
	ctx := t.Context()
	body := statement(2)

	first, _, err := h.service.Create(ctx, imports.CreateInput{
		IdempotencyKey: "same-file-a", Filename: "s.csv", FileHash: "samehash", Statement: body,
	})
	if err != nil {
		t.Fatal(err)
	}

	second, _, err := h.service.Create(ctx, imports.CreateInput{
		IdempotencyKey: "same-file-b", Filename: "s.csv", FileHash: "samehash", Statement: body,
	})
	if err != nil {
		t.Fatal(err)
	}

	for _, ref := range []string{first.Ref, second.Ref} {
		for index := range int64(2) {
			status := constant.ImportRowStatusAccepted
			if _, patchErr := h.service.PatchRow(ctx, ref, index, imports.RowUpdate{Status: &status}); patchErr != nil {
				t.Fatal(patchErr)
			}
		}
	}

	if _, reviewErr := h.service.Review(ctx, first.Ref, imports.Review{
		Action: constant.ImportActionCommit,
	}); reviewErr != nil {
		t.Fatal(reviewErr)
	}

	closed, err := h.service.Review(ctx, second.Ref, imports.Review{
		Action: constant.ImportActionCommit,
	})
	if err != nil {
		t.Fatal(err)
	}

	if closed.Status != constant.ImportStatusCommitted {
		t.Fatalf("status = %q, want committed", closed.Status)
	}

	if got := countEntries(t, h); got != 4 {
		t.Fatalf("entries = %d, want 4 (each batch owns its two rows)", got)
	}
}

func TestReplayedChunkAfterCrashDoesNotDuplicatePartBytes(t *testing.T) {
	h := newHarness(t, imports.Options{MaxRows: 10, CommitChunk: 2})
	ctx := t.Context()
	body := statement(2)
	split := bytes.Index(body, []byte("2025-02-02"))
	firstChunk := imports.ChunkInput{
		IdempotencyKey: "chunked-crash", Filename: "s.csv",
		ChunkIndex: 0, ChunkTotal: 2, Bytes: body[:split],
	}

	// Bytes reached disk before the process died, before the chunk row committed.
	if _, err := h.parts.Append(ctx, firstChunk.IdempotencyKey, firstChunk.Bytes); err != nil {
		t.Fatal(err)
	}

	if _, err := h.service.AppendChunk(ctx, firstChunk); err != nil {
		t.Fatal(err)
	}

	last, err := h.service.AppendChunk(ctx, imports.ChunkInput{
		IdempotencyKey: "chunked-crash", Filename: "s.csv",
		ChunkIndex: 1, ChunkTotal: 2, Bytes: body[split:],
	})
	if err != nil {
		t.Fatal(err)
	}

	if last.Batch.RowsTotal != 2 {
		t.Fatalf("assembled rows = %d, want 2", last.Batch.RowsTotal)
	}
}

func TestUploadingAnAlreadyCommittedStatementUnderANewKeyMarksRowsAlreadyImported(t *testing.T) {
	h := newHarness(t, imports.Options{MaxRows: 10, CommitChunk: 2})
	ctx := t.Context()
	body := statement(2)

	first, _, err := h.service.Create(ctx, imports.CreateInput{
		IdempotencyKey: "first-key", Filename: "s.csv", FileHash: "samehash", Statement: body,
	})
	if err != nil {
		t.Fatal(err)
	}
	for index := range int64(2) {
		status := constant.ImportRowStatusAccepted
		if _, patchErr := h.service.PatchRow(ctx, first.Ref, index, imports.RowUpdate{Status: &status}); patchErr != nil {
			t.Fatal(patchErr)
		}
	}
	if _, reviewErr := h.service.Review(ctx, first.Ref, imports.Review{
		Action: constant.ImportActionCommit,
	}); reviewErr != nil {
		t.Fatal(reviewErr)
	}

	second, _, err := h.service.Create(ctx, imports.CreateInput{
		IdempotencyKey: "second-key", Filename: "s.csv", FileHash: "samehash", Statement: body,
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, row := range second.Rows {
		if row.ClashKind != constant.ImportClashAlreadyImported ||
			row.Status != constant.ImportRowStatusSkipped {
			t.Fatalf("second upload row = %+v, want already_imported skipped", row)
		}
	}
}
