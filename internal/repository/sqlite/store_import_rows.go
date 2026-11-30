package sqlite

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Store) ImportRows(ctx context.Context, batchRef string) ([]entity.ImportRow, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ImportRows")
	defer endSpan()

	rows, err := s.db.QueryContext(ctx,
		`SELECT `+importRowColumns+` FROM import_rows WHERE batch_ref = ? ORDER BY row_index`, batchRef)
	if err != nil {
		return nil, fmt.Errorf("select import rows: %w", err)
	}

	defer func() { _ = rows.Close() }()

	out := make([]entity.ImportRow, 0)

	for rows.Next() {
		row, scanErr := scanImportRowRow(rows)
		if scanErr != nil {
			return nil, scanErr
		}

		out = append(out, row)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate import rows: %w", err)
	}

	return out, nil
}

func (s *Store) EditImportRow(
	ctx context.Context,
	row entity.ImportRow,
	expiresAt time.Time,
	events []entity.ImportEvent,
) (entity.ImportRow, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.EditImportRow")
	defer endSpan()

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		ref, status, err := importRowBatchState(ctx, tx, row.ID)
		if err != nil {
			return err
		}

		if status != constant.ImportStatusDraft {
			return fmt.Errorf("%w: %s is %s", entity.ErrImportClosed, ref, status)
		}

		if err := updateImportRowDraft(ctx, tx, row); err != nil {
			return err
		}

		if err := extendImportBatchDraft(ctx, tx, row.BatchRef, expiresAt); err != nil {
			return err
		}

		for _, event := range events {
			event.BatchRef = ref

			if _, insertErr := insertImportEvent(ctx, tx, event); insertErr != nil {
				return insertErr
			}
		}

		return nil
	})
	if err != nil {
		return entity.ImportRow{}, err
	}

	return row, nil
}

func (s *Store) BeginImportCommit(ctx context.Context, ref string) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.BeginImportCommit")
	defer endSpan()

	res, err := s.db.ExecContext(ctx,
		`UPDATE import_batches SET status = ? WHERE ref = ? AND status = ?`,
		constant.ImportStatusCommitting, ref, constant.ImportStatusDraft)
	if err != nil {
		return false, fmt.Errorf("begin import commit: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return false, fmt.Errorf("import batch rows: %w", err)
	}

	return affected > 0, nil
}

func (s *Store) ExpiredImportBatches(
	ctx context.Context,
	now time.Time,
	limit int,
) ([]entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ExpiredImportBatches")
	defer endSpan()

	return scanRows(ctx, s.db, "expired import batches",
		`SELECT ref, file_hash, trace_parent FROM import_batches
		 WHERE status = ? AND expires_at < ?
		 ORDER BY expires_at ASC, id ASC
		 LIMIT ?`,
		[]any{
			constant.ImportStatusDraft,
			now.UTC().Format(constant.TimestampLayout),
			clampLimit(limit),
		},
		func(scanner interface{ Scan(dest ...any) error }) (entity.ImportBatch, error) {
			var batch entity.ImportBatch

			err := scanner.Scan(&batch.Ref, &batch.FileHash, &batch.TraceParent)

			return batch, err
		},
	)
}

func (s *Store) DropImportBatch(ctx context.Context, ref string, event entity.ImportEvent) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.DropImportBatch")
	defer endSpan()

	var dropped int

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		res, execErr := tx.ExecContext(ctx,
			`DELETE FROM import_rows WHERE batch_ref = ?`,
			ref)
		if execErr != nil {
			return fmt.Errorf("delete import rows: %w", execErr)
		}

		count, countErr := res.RowsAffected()
		if countErr != nil {
			return fmt.Errorf("import rows dropped: %w", countErr)
		}

		dropped = int(count)

		event.BatchRef = ref

		if _, insertErr := insertImportEvent(ctx, tx, event); insertErr != nil {
			return insertErr
		}

		if _, execErr = tx.ExecContext(ctx,
			`DELETE FROM import_batches WHERE ref = ?`, ref); execErr != nil {
			return fmt.Errorf("delete import batch: %w", execErr)
		}

		return nil
	})
	if err != nil {
		return 0, err
	}

	return dropped, nil
}
