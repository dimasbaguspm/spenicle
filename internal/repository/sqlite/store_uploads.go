package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Store) InsertImportEvent(
	ctx context.Context,
	event entity.ImportEvent,
) (entity.ImportEvent, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.InsertImportEvent")
	defer endSpan()

	return insertImportEvent(ctx, s.db, event)
}

func (s *Store) ListImportEvents(
	ctx context.Context,
	filter entity.ImportEventFilter,
) ([]entity.ImportEvent, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListImportEvents")
	defer endSpan()

	builder := newList("import_events", importEventColumns)
	builder.and("import_events.batch_ref = ?", filter.BatchRef)
	builder.before("import_events.id", "import_events", filter.Cursor)
	builder.orderBy("import_events.id DESC")

	return pageScan(ctx, s.db, "import events", builder, clampLimit(filter.Limit), scanImportEventRow)
}

func insertImportEvent(
	ctx context.Context,
	exec sqlExecer,
	event entity.ImportEvent,
) (entity.ImportEvent, error) {
	res, err := exec.ExecContext(ctx, `
		INSERT INTO import_events (ref, batch_ref, kind, row_index, payload_json, actor, at)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		refOf(event),
		event.BatchRef,
		event.Kind,
		nullRowIndex(event.RowIndex),
		nullString(event.Payload),
		event.Actor,
		event.At.UTC().Format(constant.TimestampLayout),
	)
	if err != nil {
		return entity.ImportEvent{}, fmt.Errorf("insert import event: %w", err)
	}

	id, err := res.LastInsertId()
	if err != nil {
		return entity.ImportEvent{}, fmt.Errorf("import event id: %w", err)
	}

	event.ID = id

	return event, nil
}

func scanImportEventRow(scanner interface{ Scan(dest ...any) error }) (entity.ImportEvent, error) {
	var (
		event    entity.ImportEvent
		rowIndex sql.NullInt64
		payload  sql.NullString
		atRaw    string
	)

	err := scanner.Scan(
		&event.ID, &event.Ref, &event.BatchRef, &event.Kind, &rowIndex, &payload,
		&event.Actor, &atRaw,
	)
	if err != nil {
		return entity.ImportEvent{}, err
	}

	if rowIndex.Valid {
		index := int(rowIndex.Int64)
		event.RowIndex = &index
	}

	event.Payload = payload.String

	if event.At, err = parseTimestamp("at", atRaw); err != nil {
		return entity.ImportEvent{}, err
	}

	return event, nil
}

func (s *Store) InsertImportUpload(
	ctx context.Context,
	upload entity.ImportUpload,
) (entity.ImportUpload, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.InsertImportUpload")
	defer endSpan()

	if upload.Ref == "" {
		upload.Ref = uuid.New()
	}

	res, err := s.db.ExecContext(ctx, `
		INSERT INTO import_uploads
			(ref, idempotency_key, file_hash, filename, chunk_total, received_chunks, received_bytes,
			 status, created_at, updated_at, completed_at)
		VALUES (?, ?, NULL, ?, ?, 0, 0, ?, ?, ?, NULL)`,
		upload.Ref,
		upload.IdempotencyKey,
		upload.Filename,
		upload.ChunkTotal,
		upload.Status,
		upload.CreatedAt.UTC().Format(constant.TimestampLayout),
		upload.UpdatedAt.UTC().Format(constant.TimestampLayout),
	)
	if err != nil {
		return entity.ImportUpload{}, fmt.Errorf("insert import upload: %w", err)
	}

	id, err := res.LastInsertId()
	if err != nil {
		return entity.ImportUpload{}, fmt.Errorf("import upload id: %w", err)
	}

	upload.ID = id
	upload.ReceivedChunks = 0
	upload.ReceivedBytes = 0

	return upload, nil
}

func (s *Store) ImportUploadByIdempotencyKey(
	ctx context.Context,
	clientID string,
) (entity.ImportUpload, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ImportUploadByIdempotencyKey")
	defer endSpan()

	return scanImportUpload(s.db.QueryRowContext(ctx,
		`SELECT `+importUploadColumns+` FROM import_uploads WHERE idempotency_key = ?`, clientID))
}

func (s *Store) ImportUploadByRef(
	ctx context.Context,
	ref string,
) (entity.ImportUpload, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ImportUploadByRef")
	defer endSpan()

	return scanImportUpload(s.db.QueryRowContext(ctx,
		`SELECT `+importUploadColumns+` FROM import_uploads WHERE ref = ?`, ref))
}

func (s *Store) AppendImportChunk(
	ctx context.Context,
	ref string,
	index int,
	bytes int64,
	chunkHash string,
	at time.Time,
) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AppendImportChunk")
	defer endSpan()

	var inserted bool

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		var existing sql.NullString

		queryErr := tx.QueryRowContext(ctx, `
			SELECT chunk_sha256 FROM import_upload_chunks
			WHERE upload_ref = ? AND chunk_index = ?`, ref, index).Scan(&existing)
		if queryErr != nil && !errors.Is(queryErr, sql.ErrNoRows) {
			return fmt.Errorf("read import chunk: %w", queryErr)
		}

		if queryErr == nil {
			if existing.String != chunkHash {
				return fmt.Errorf("%w: chunk %d", entity.ErrImportChunkConflict, index)
			}

			return nil
		}

		if _, execErr := tx.ExecContext(ctx, `
			INSERT INTO import_upload_chunks
				(upload_ref, chunk_index, bytes, chunk_sha256, created_at)
			VALUES (?, ?, ?, ?, ?)`,
			ref, index, bytes, chunkHash, at.UTC().Format(constant.TimestampLayout),
		); execErr != nil {
			return fmt.Errorf("insert import chunk: %w", execErr)
		}

		if _, updateErr := tx.ExecContext(ctx, `
			UPDATE import_uploads SET
				received_chunks = received_chunks + 1,
				received_bytes = received_bytes + ?,
				updated_at = ?
			WHERE ref = ?`,
			bytes, at.UTC().Format(constant.TimestampLayout), ref,
		); updateErr != nil {
			return fmt.Errorf("advance import upload: %w", updateErr)
		}

		inserted = true

		return nil
	})
	if err != nil {
		return false, err
	}

	return inserted, nil
}

func (s *Store) CompleteImportUpload(
	ctx context.Context,
	ref, fileHash string,
	at time.Time,
) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CompleteImportUpload")
	defer endSpan()

	res, err := s.db.ExecContext(ctx, `
		UPDATE import_uploads SET
			status = ?, file_hash = ?, completed_at = ?, updated_at = ?
		WHERE ref = ? AND status = ?`,
		constant.ImportUploadStatusComplete,
		fileHash,
		at.UTC().Format(constant.TimestampLayout),
		at.UTC().Format(constant.TimestampLayout),
		ref,
		constant.ImportUploadStatusOpen,
	)
	if err != nil {
		return false, fmt.Errorf("complete import upload: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return false, fmt.Errorf("import upload rows: %w", err)
	}

	return affected > 0, nil
}

func (s *Store) ExpiredImportUploads(
	ctx context.Context,
	before time.Time,
	limit int,
) ([]entity.ImportUpload, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ExpiredImportUploads")
	defer endSpan()

	return scanRows(ctx, s.db, "expired import uploads",
		`SELECT `+importUploadColumns+` FROM import_uploads
		 WHERE status = ? AND updated_at < ?
		 ORDER BY updated_at ASC, id ASC
		 LIMIT ?`,
		[]any{
			constant.ImportUploadStatusOpen,
			before.UTC().Format(constant.TimestampLayout),
			clampLimit(limit),
		},
		scanImportUploadRow,
	)
}

func (s *Store) DropImportUpload(ctx context.Context, ref string) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.DropImportUpload")
	defer endSpan()

	var dropped int

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		res, execErr := tx.ExecContext(ctx,
			`DELETE FROM import_upload_chunks
			 WHERE upload_ref = ?`,
			ref)
		if execErr != nil {
			return fmt.Errorf("delete import chunks: %w", execErr)
		}

		count, countErr := res.RowsAffected()
		if countErr != nil {
			return fmt.Errorf("import chunks dropped: %w", countErr)
		}

		dropped = int(count)

		if _, execErr = tx.ExecContext(ctx,
			`DELETE FROM import_uploads WHERE ref = ?`, ref); execErr != nil {
			return fmt.Errorf("delete import upload: %w", execErr)
		}

		return nil
	})
	if err != nil {
		return 0, err
	}

	return dropped, nil
}

func scanImportUpload(row *sql.Row) (entity.ImportUpload, bool, error) {
	upload, err := scanImportUploadRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.ImportUpload{}, false, nil
	}

	if err != nil {
		return entity.ImportUpload{}, false, err
	}

	return upload, true, nil
}

func scanImportUploadRow(scanner interface{ Scan(dest ...any) error }) (entity.ImportUpload, error) {
	var (
		upload      entity.ImportUpload
		createdRaw  string
		updatedRaw  string
		completedAt sql.NullString
	)

	err := scanner.Scan(
		&upload.ID, &upload.Ref, &upload.IdempotencyKey, &upload.FileHash, &upload.Filename,
		&upload.ChunkTotal, &upload.ReceivedChunks, &upload.ReceivedBytes, &upload.Status,
		&createdRaw, &updatedRaw, &completedAt,
	)
	if err != nil {
		return entity.ImportUpload{}, err
	}

	if upload.CreatedAt, err = parseTimestamp("created_at", createdRaw); err != nil {
		return entity.ImportUpload{}, err
	}

	if upload.UpdatedAt, err = parseTimestamp("updated_at", updatedRaw); err != nil {
		return entity.ImportUpload{}, err
	}

	if completedAt.Valid {
		upload.CompletedAt, err = timestampOf("completed_at", completedAt.String)
		if err != nil {
			return entity.ImportUpload{}, err
		}
	}

	return upload, nil
}

func nullRowIndex(index *int) sql.NullInt64 {
	if index == nil {
		return sql.NullInt64{}
	}

	return sql.NullInt64{Int64: int64(*index), Valid: true}
}

func refOf(event entity.ImportEvent) string {
	if event.Ref == "" {
		return uuid.New()
	}

	return event.Ref
}
