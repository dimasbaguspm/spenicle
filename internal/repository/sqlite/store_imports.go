package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const importBatchColumns = `import_batches.id, import_batches.ref, import_batches.idempotency_key,
	import_batches.file_hash, import_batches.filename, import_batches.status,
	import_batches.rows_total, import_batches.currency, import_batches.created_at,
	import_batches.expires_at, import_batches.committed_at, import_batches.rejected_at,
	import_batches.trace_parent`

const importRowColumns = `id, ref, batch_ref, row_index, occurred_on, amount_minor, currency, description,
	account_ref, category_ref, payee_ref, status, clash_kind, clash_entry_ref, edited_at,
	edited_fields, created_at, updated_at`

const importEventColumns = `id, ref, batch_ref, kind, row_index, payload_json, actor, at`

const (
	importRowChunkSize   = 200
	importRowColumnCount = 18
	importRowInsertHead  = `INSERT INTO import_rows
		(id, ref, batch_ref, row_index, occurred_on, amount_minor, currency, description, account_ref,
		 category_ref, payee_ref, status, clash_kind, clash_entry_ref, edited_at, edited_fields,
		 created_at, updated_at) VALUES `
	importRowInsertValues = `(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
)

func (s *Store) InsertImportBatch(ctx context.Context, batch entity.ImportBatch) (entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.InsertImportBatch")
	defer endSpan()

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		saved, insertErr := insertImportBatch(ctx, tx, batch)
		if insertErr != nil {
			return insertErr
		}

		batch = saved

		return nil
	})
	if err != nil {
		return entity.ImportBatch{}, err
	}

	return batch, nil
}

func (s *Store) InsertImportBatchWithEvent(
	ctx context.Context,
	batch entity.ImportBatch,
	event entity.ImportEvent,
) (entity.ImportBatch, error) {
	writeEvent := func(ctx context.Context, exec sqlExecer, saved entity.ImportBatch) error {
		event.BatchRef = saved.Ref
		_, err := insertImportEvent(ctx, exec, event)

		return err
	}

	return insertWithEvent(
		ctx,
		s,
		"Repository.Sqlite.InsertImportBatchWithEvent",
		batch,
		entity.ImportBatch{},
		insertImportBatch,
		writeEvent,
	)
}

func insertImportBatch(
	ctx context.Context,
	exec sqlExecer,
	batch entity.ImportBatch,
) (entity.ImportBatch, error) {
	if batch.Ref == "" {
		batch.Ref = uuid.New()
	}

	res, err := exec.ExecContext(ctx, `
		INSERT INTO import_batches
			(ref, idempotency_key, file_hash, filename, status, rows_total, currency,
			 created_at, expires_at, committed_at, rejected_at, trace_parent)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
		batch.Ref,
		batch.IdempotencyKey,
		batch.FileHash,
		batch.Filename,
		batch.Status,
		batch.RowsTotal,
		batch.Currency,
		batch.CreatedAt.UTC().Format(constant.TimestampLayout),
		batch.ExpiresAt.UTC().Format(constant.TimestampLayout),
		batch.TraceParent,
	)
	if err != nil {
		return entity.ImportBatch{}, fmt.Errorf("insert import batch: %w", err)
	}

	id, err := res.LastInsertId()
	if err != nil {
		return entity.ImportBatch{}, fmt.Errorf("import batch id: %w", err)
	}

	batch.ID = id

	for index := range batch.Rows {
		batch.Rows[index].BatchRef = batch.Ref
	}

	if rowErr := insertImportRows(ctx, exec, batch.Rows); rowErr != nil {
		return entity.ImportBatch{}, rowErr
	}

	return batch, nil
}

func (s *Store) ImportBatchByRef(ctx context.Context, ref string) (entity.ImportBatch, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ImportBatchByRef")
	defer endSpan()

	return scanImportBatch(s.db.QueryRowContext(ctx,
		`SELECT `+importBatchColumns+` FROM import_batches WHERE ref = ?`, ref))
}

func (s *Store) ImportBatchByIdempotencyKey(
	ctx context.Context,
	clientID string,
) (entity.ImportBatch, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ImportBatchByIdempotencyKey")
	defer endSpan()

	return scanImportBatch(s.db.QueryRowContext(ctx,
		`SELECT `+importBatchColumns+` FROM import_batches WHERE idempotency_key = ?`, clientID))
}

func (s *Store) ListImportBatches(
	ctx context.Context,
	filter entity.ImportFilter,
) ([]entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListImportBatches")
	defer endSpan()

	builder := newList("import_batches", importBatchColumns)
	builder.eq("import_batches.status", filter.Status)
	builder.before("import_batches.id", "import_batches", filter.Cursor)
	builder.orderBy("import_batches.id DESC")

	return pageScan(ctx, s.db, "import batches", builder, clampLimit(filter.Limit), scanImportBatchRow)
}

func (s *Store) CloseImportBatch(
	ctx context.Context,
	ref, status, expected string,
	at time.Time,
	event entity.ImportEvent,
) (entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CloseImportBatch")
	defer endSpan()

	column := "committed_at"
	if status == constant.ImportStatusRejected {
		column = "rejected_at"
	}

	var batch entity.ImportBatch

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		var current string
		if scanErr := tx.QueryRowContext(ctx,
			`SELECT status FROM import_batches WHERE ref = ?`, ref,
		).Scan(&current); scanErr != nil {
			if errors.Is(scanErr, sql.ErrNoRows) {
				return fmt.Errorf("%w: import batch %s", entity.ErrNotFound, ref)
			}

			return fmt.Errorf("import batch status: %w", scanErr)
		}

		if current != expected {
			return fmt.Errorf("%w: %s is %s", entity.ErrImportClosed, ref, current)
		}

		if _, execErr := tx.ExecContext(ctx,
			`UPDATE import_batches SET status = ?, `+column+` = ? WHERE ref = ? AND status = ?`,
			status, at.UTC().Format(constant.TimestampLayout), ref, expected,
		); execErr != nil {
			return fmt.Errorf("close import batch: %w", execErr)
		}

		if event.Kind != "" {
			event.BatchRef = ref

			if _, insertErr := insertImportEvent(ctx, tx, event); insertErr != nil {
				return insertErr
			}
		}

		loaded, found, scanErr := scanImportBatch(tx.QueryRowContext(ctx,
			`SELECT `+importBatchColumns+` FROM import_batches WHERE ref = ?`, ref))
		if scanErr != nil {
			return scanErr
		}

		if !found {
			return fmt.Errorf("%w: import batch %s", entity.ErrNotFound, ref)
		}

		batch = loaded

		return nil
	})
	if err != nil {
		return entity.ImportBatch{}, err
	}

	return batch, nil
}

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

func importRowBatchState(ctx context.Context, tx *sql.Tx, rowID int64) (string, string, error) {
	var ref, status string

	err := tx.QueryRowContext(ctx, `
		SELECT b.ref, b.status FROM import_rows r
		JOIN import_batches b ON b.ref = r.batch_ref WHERE r.id = ?`, rowID,
	).Scan(&ref, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return "", "", fmt.Errorf("%w: import row %d", entity.ErrNotFound, rowID)
	}

	if err != nil {
		return "", "", fmt.Errorf("import row batch: %w", err)
	}

	return ref, status, nil
}

func updateImportRowDraft(ctx context.Context, tx *sql.Tx, row entity.ImportRow) error {
	res, err := tx.ExecContext(ctx, `
		UPDATE import_rows SET
			occurred_on = ?, amount_minor = ?, currency = ?, description = ?, category_ref = ?,
			payee_ref = ?, status = ?, edited_at = ?, edited_fields = ?, updated_at = ?
		WHERE id = ? AND batch_ref = ?`,
		row.OccurredOn.Format(constant.DateLayout),
		row.AmountMinor,
		row.Currency,
		row.Description,
		nullString(row.CategoryRef),
		nullString(row.PayeeRef),
		row.Status,
		nullTime(row.EditedAt),
		nullString(row.EditedFields),
		row.UpdatedAt.UTC().Format(constant.TimestampLayout),
		row.ID,
		row.BatchRef,
	)
	if err != nil {
		return fmt.Errorf("update import row: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("import row rows: %w", err)
	}

	if affected == 0 {
		return fmt.Errorf("%w: import row %d", entity.ErrNotFound, row.ID)
	}

	return nil
}

func extendImportBatchDraft(
	ctx context.Context,
	tx *sql.Tx,
	batchRef string,
	expiresAt time.Time,
) error {
	_, err := tx.ExecContext(ctx, `
		UPDATE import_batches SET expires_at = ?
		WHERE ref = ? AND status = ?`,
		expiresAt.UTC().Format(constant.TimestampLayout), batchRef, constant.ImportStatusDraft,
	)
	if err != nil {
		return fmt.Errorf("extend import batch: %w", err)
	}

	return nil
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

func insertImportRows(ctx context.Context, exec sqlExecer, rows []entity.ImportRow) error {
	lastIDQuery := `SELECT COALESCE(MAX(id), 0) FROM import_rows`

	var lastID int64
	if err := exec.QueryRowContext(ctx, lastIDQuery).Scan(&lastID); err != nil {
		return fmt.Errorf("import row id high water: %w", err)
	}

	nextID := lastID + 1

	for start := 0; start < len(rows); start += importRowChunkSize {
		end := min(start+importRowChunkSize, len(rows))
		chunk := rows[start:end]

		var query strings.Builder

		query.WriteString(importRowInsertHead)

		args := make([]any, 0, len(chunk)*importRowColumnCount)

		for index := range chunk {
			row := &chunk[index]
			if row.Ref == "" {
				row.Ref = uuid.New()
			}

			row.ID = nextID

			nextID++

			if index > 0 {
				query.WriteByte(',')
			}

			query.WriteString(importRowInsertValues)

			args = append(args,
				row.ID,
				row.Ref,
				row.BatchRef,
				row.RowIndex,
				row.OccurredOn.Format(constant.DateLayout),
				row.AmountMinor,
				row.Currency,
				row.Description,
				row.AccountRef,
				nullString(row.CategoryRef),
				nullString(row.PayeeRef),
				row.Status,
				nullString(row.ClashKind),
				nullString(row.ClashEntryRef),
				nullTime(row.EditedAt),
				nullString(row.EditedFields),
				row.CreatedAt.UTC().Format(constant.TimestampLayout),
				row.UpdatedAt.UTC().Format(constant.TimestampLayout),
			)
		}

		if _, err := exec.ExecContext(ctx, query.String(), args...); err != nil {
			return fmt.Errorf("insert import rows: %w", err)
		}
	}

	return nil
}

func scanImportBatch(row *sql.Row) (entity.ImportBatch, bool, error) {
	batch, err := scanImportBatchRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.ImportBatch{}, false, nil
	}

	if err != nil {
		return entity.ImportBatch{}, false, err
	}

	return batch, true, nil
}

func scanImportBatchRow(scanner interface{ Scan(dest ...any) error }) (entity.ImportBatch, error) {
	var (
		batch      entity.ImportBatch
		createdRaw string
		expiresRaw string
		committed  sql.NullString
		rejected   sql.NullString
	)

	err := scanner.Scan(
		&batch.ID, &batch.Ref, &batch.IdempotencyKey, &batch.FileHash, &batch.Filename,
		&batch.Status, &batch.RowsTotal, &batch.Currency, &createdRaw, &expiresRaw,
		&committed, &rejected, &batch.TraceParent,
	)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	if batch.CreatedAt, err = parseTimestamp("created_at", createdRaw); err != nil {
		return entity.ImportBatch{}, err
	}

	if batch.ExpiresAt, err = parseTimestamp("expires_at", expiresRaw); err != nil {
		return entity.ImportBatch{}, err
	}

	if committed.Valid {
		batch.CommittedAt, err = timestampOf("committed_at", committed.String)
		if err != nil {
			return entity.ImportBatch{}, err
		}
	}

	if rejected.Valid {
		batch.RejectedAt, err = timestampOf("rejected_at", rejected.String)
		if err != nil {
			return entity.ImportBatch{}, err
		}
	}

	return batch, nil
}

func scanImportRowRow(scanner interface{ Scan(dest ...any) error }) (entity.ImportRow, error) {
	var (
		row          entity.ImportRow
		occurredRaw  string
		category     sql.NullString
		payee        sql.NullString
		clashKind    sql.NullString
		clashEntry   sql.NullString
		editedAt     sql.NullString
		editedFields sql.NullString
		createdRaw   string
		updatedRaw   string
	)

	err := scanner.Scan(
		&row.ID, &row.Ref, &row.BatchRef, &row.RowIndex, &occurredRaw, &row.AmountMinor,
		&row.Currency, &row.Description, &row.AccountRef, &category, &payee, &row.Status, &clashKind,
		&clashEntry, &editedAt, &editedFields, &createdRaw, &updatedRaw,
	)
	if err != nil {
		return entity.ImportRow{}, err
	}

	if editedAt.Valid {
		row.EditedAt, err = timestampOf("edited_at", editedAt.String)
		if err != nil {
			return entity.ImportRow{}, err
		}
	}

	row.EditedFields = editedFields.String

	if row.OccurredOn, err = time.Parse(constant.DateLayout, occurredRaw); err != nil {
		return entity.ImportRow{}, fmt.Errorf("occurred_on %q: %w", occurredRaw, err)
	}

	if row.CreatedAt, err = parseTimestamp("created_at", createdRaw); err != nil {
		return entity.ImportRow{}, err
	}

	if row.UpdatedAt, err = parseTimestamp("updated_at", updatedRaw); err != nil {
		return entity.ImportRow{}, err
	}

	row.CategoryRef = category.String
	row.PayeeRef = payee.String
	row.ClashKind = clashKind.String
	row.ClashEntryRef = clashEntry.String

	return row, nil
}

func parseTimestamp(field, raw string) (time.Time, error) {
	parsed, err := time.Parse(constant.TimestampLayout, raw)
	if err != nil {
		return time.Time{}, fmt.Errorf("%s %q: %w", field, raw, err)
	}

	return parsed, nil
}

func timestampOf(field, raw string) (*time.Time, error) {
	parsed, err := parseTimestamp(field, raw)
	if err != nil {
		return nil, err
	}

	return &parsed, nil
}

const importUploadColumns = `id, ref, idempotency_key, COALESCE(file_hash, ''), filename, chunk_total,
	received_chunks, received_bytes, status, created_at, updated_at, completed_at`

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
