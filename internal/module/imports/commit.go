package imports

import (
	"context"
	"fmt"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
)

func (s *Service) commit(
	ctx context.Context,
	batch entity.ImportBatch,
) (entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.Commit")
	defer endSpan()

	switch batch.Status {
	case constant.ImportStatusCommitted:
		return s.load(ctx, batch)
	case constant.ImportStatusCommitting:
		return s.resumeCommit(ctx, batch)
	case constant.ImportStatusDraft:
	default:
		return entity.ImportBatch{}, closedError(batch)
	}

	begun, err := s.batches.BeginImportCommit(ctx, batch.Ref)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	if !begun {
		return s.commitRace(ctx, batch)
	}

	batch.Status = constant.ImportStatusCommitting

	return s.postChunks(ctx, batch, false)
}

func (s *Service) commitRace(
	ctx context.Context,
	batch entity.ImportBatch,
) (entity.ImportBatch, error) {
	fresh, found, err := s.batches.ImportBatchByRef(ctx, batch.Ref)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	if !found {
		return entity.ImportBatch{}, fmt.Errorf("%w: import batch %s", entity.ErrNotFound, batch.Ref)
	}

	switch fresh.Status {
	case constant.ImportStatusCommitted:
		return s.load(ctx, fresh)
	case constant.ImportStatusCommitting:
		return s.resumeCommit(ctx, fresh)
	default:
		return entity.ImportBatch{}, closedError(fresh)
	}
}

func (s *Service) resumeCommit(
	ctx context.Context,
	batch entity.ImportBatch,
) (entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.ResumeCommit")
	defer endSpan()

	return s.postChunks(ctx, batch, true)
}

func (s *Service) postChunks(
	ctx context.Context,
	batch entity.ImportBatch,
	resume bool,
) (entity.ImportBatch, error) {
	rows, err := s.batches.ImportRows(ctx, batch.Ref)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	accepted := acceptedOnly(rows)
	total := len(accepted)

	pending := accepted
	if resume {
		pending, err = s.pendingRows(ctx, batch, rows)
		if err != nil {
			return entity.ImportBatch{}, err
		}
	}

	category, err := s.unsorted(ctx)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	pendingTotal := total - len(pending)

	if postErr := s.postPending(ctx, batch, pending, category.Ref, pendingTotal, total); postErr != nil {
		return entity.ImportBatch{}, postErr
	}

	closed, err := s.batches.CloseImportBatch(
		ctx, batch.Ref, constant.ImportStatusCommitted, constant.ImportStatusCommitting,
		s.clock.Now(), s.makeEvent(batch, constant.ImportEventCommitted, nil, ""),
	)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	closed.Rows = rows

	return closed, nil
}

func (s *Service) postPending(
	ctx context.Context,
	batch entity.ImportBatch,
	pending []entity.ImportRow,
	categoryRef string,
	done, total int,
) error {
	for start := 0; start < len(pending); start += s.options.CommitChunk {
		if err := ctx.Err(); err != nil {
			return fmt.Errorf("commit cancelled between chunks: %w", err)
		}

		end := min(start+s.options.CommitChunk, len(pending))
		chunk := pending[start:end]

		known, err := s.knownAccounts(ctx, chunk, categoryRef)
		if err != nil {
			return err
		}

		for _, row := range chunk {
			if postErr := s.postRow(ctx, batch, row, categoryRef, known); postErr != nil {
				return postErr
			}
		}

		done += end - start

		payload := jsonPayload(commitProgress{RowsDone: done, RowsTotal: total})
		if err := s.record(ctx, batch, constant.ImportEventCommitting, payload); err != nil {
			return err
		}
	}

	return nil
}

func (s *Service) pendingRows(
	ctx context.Context,
	batch entity.ImportBatch,
	rows []entity.ImportRow,
) ([]entity.ImportRow, error) {
	keys := make([]string, 0, len(rows))

	for _, row := range rows {
		if row.Status == constant.ImportRowStatusAccepted {
			keys = append(keys, rowIdempotencyKey(batch.FileHash, batch.Ref, row.RowIndex))
		}
	}

	posted, err := s.entries.EntryRefsByIdempotencyKeys(ctx, keys)
	if err != nil {
		return nil, fmt.Errorf("resume probe: %w", err)
	}

	pending := make([]entity.ImportRow, 0, len(keys))

	for _, row := range rows {
		if row.Status != constant.ImportRowStatusAccepted {
			continue
		}

		if _, done := posted[rowIdempotencyKey(batch.FileHash, batch.Ref, row.RowIndex)]; done {
			continue
		}

		pending = append(pending, row)
	}

	return pending, nil
}

func (s *Service) postRow(
	ctx context.Context,
	batch entity.ImportBatch,
	row entity.ImportRow,
	categoryRef string,
	known map[string]entity.Account,
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.PostRow")
	defer endSpan()

	categoryRef = categoryOf(row, categoryRef)

	_, _, err := s.postings.Post(ctx, ledger.PostInput{
		IdempotencyKey: rowIdempotencyKey(batch.FileHash, batch.Ref, row.RowIndex),
		OccurredOn:     row.OccurredOn,
		PayeeRef:       row.PayeeRef,
		Note:           row.Description,
		Currency:       batchCurrency(row, batch),
		Source:         constant.EntrySourceStatement,
		KnownAccounts:  known,
		Postings: []ledger.PostingInput{
			{AccountRef: row.AccountRef, AmountMinor: -row.AmountMinor},
			{AccountRef: categoryRef, AmountMinor: row.AmountMinor},
		},
	})
	if err != nil {
		return fmt.Errorf("post import row %d: %w", row.RowIndex, err)
	}

	return nil
}
