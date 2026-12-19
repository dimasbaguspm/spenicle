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

const captureColumns = `captures.id, captures.ref, captures.kind, captures.status,
	captures.idempotency_key, captures.dedupe_key, captures.group_label, captures.artifact_hash,
	p.raw_text, p.draft_json, p.extraction_error, captures.extraction_job_ref,
	captures.extraction_rail, captures.extraction_model, captures.resolved_entry_ref,
	captures.resolution_note, captures.received_at, captures.resolved_at`

const captureJoin = `LEFT JOIN capture_payloads p ON p.capture_ref = captures.ref`

func (s *Store) InsertCapture(ctx context.Context, capture entity.Capture) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.InsertCapture")
	defer endSpan()

	var saved entity.Capture

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		var insertErr error

		saved, insertErr = insertCaptureTx(ctx, tx, capture, nil)

		return insertErr
	})
	if err != nil {
		return entity.Capture{}, err
	}

	return saved, nil
}

func (s *Store) InsertCaptureWithArtifact(
	ctx context.Context,
	capture entity.Capture,
	artifact entity.Artifact,
) (entity.Capture, entity.Artifact, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.InsertCaptureWithArtifact")
	defer endSpan()

	var (
		savedCapture  entity.Capture
		savedArtifact entity.Artifact
	)

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		var insertErr error

		savedCapture, insertErr = insertCaptureTx(ctx, tx, capture, &artifact)
		if insertErr != nil {
			return insertErr
		}

		savedArtifact = artifact

		return nil
	})
	if err != nil {
		return entity.Capture{}, entity.Artifact{}, err
	}

	return savedCapture, savedArtifact, nil
}

func insertCaptureTx(
	ctx context.Context,
	tx *sql.Tx,
	capture entity.Capture,
	artifact *entity.Artifact,
) (entity.Capture, error) {
	if capture.Ref == "" {
		capture.Ref = uuid.New()
	}

	res, execErr := tx.ExecContext(ctx, `
		INSERT INTO captures
			(ref, kind, status, idempotency_key, dedupe_key, group_label, artifact_hash,
			 extraction_job_ref, extraction_rail, extraction_model,
			 resolved_entry_ref, resolution_note, received_at, resolved_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		capture.Ref,
		capture.Kind,
		capture.Status,
		nullString(capture.IdempotencyKey),
		capture.DedupeKey,
		nullString(capture.GroupLabel),
		nullString(capture.ArtifactHash),
		nullString(capture.JobRef),
		nullString(capture.ExtractionRail),
		nullString(capture.ExtractionModel),
		nullString(capture.ResolvedEntryRef),
		nullString(capture.ResolutionNote),
		capture.ReceivedAt.Format(constant.TimestampLayout),
		nullTime(capture.ResolvedAt),
	)
	if execErr != nil {
		return entity.Capture{}, fmt.Errorf("insert capture: %w", uniqueViolation(execErr))
	}

	id, idErr := res.LastInsertId()
	if idErr != nil {
		return entity.Capture{}, fmt.Errorf("capture id: %w", idErr)
	}

	capture.ID = id

	if payloadErr := insertCapturePayload(ctx, tx, capture); payloadErr != nil {
		return entity.Capture{}, payloadErr
	}

	if artifact != nil {
		artifact.CaptureRef = capture.Ref

		if _, insertErr := insertArtifactRow(ctx, tx, *artifact); insertErr != nil {
			return entity.Capture{}, insertErr
		}
	}

	if auditErr := appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityCapture,
		ID:     capture.ID,
		Ref:    capture.Ref,
		Action: constant.AuditActionCreate,
		To:     entity.CaptureChanged{Kind: capture.Kind, Status: capture.Status},
	}); auditErr != nil {
		return entity.Capture{}, auditErr
	}

	return capture, nil
}

func (s *Store) CaptureByDedupeKey(ctx context.Context, key string) (entity.Capture, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CaptureByDedupeKey")
	defer endSpan()

	return s.scanCapture(ctx, s.db.QueryRowContext(ctx,
		`SELECT `+captureColumns+` FROM captures `+captureJoin+` WHERE captures.dedupe_key = ?`, key))
}

func (s *Store) CaptureByIdempotencyKey(ctx context.Context, clientID string) (entity.Capture, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CaptureByIdempotencyKey")
	defer endSpan()

	if clientID == "" {
		return entity.Capture{}, false, nil
	}

	return s.scanCapture(ctx, s.db.QueryRowContext(ctx,
		`SELECT `+captureColumns+` FROM captures `+captureJoin+
			` WHERE captures.idempotency_key = ?`, clientID))
}

func (s *Store) CaptureByRef(ctx context.Context, ref string) (entity.Capture, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CaptureByRef")
	defer endSpan()

	return s.scanCapture(ctx, s.db.QueryRowContext(ctx,
		`SELECT `+captureColumns+` FROM captures `+captureJoin+` WHERE captures.ref = ?`, ref))
}

func (s *Store) ListCaptures(ctx context.Context, filter entity.CaptureFilter) ([]entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListCaptures")
	defer endSpan()

	limit := clampLimit(filter.Limit)

	builder := newList("captures", captureColumns)
	builder.join(captureJoin)
	builder.inList("captures.status", filter.Statuses)
	builder.inList("captures.ref", filter.Refs)
	builder.beforeRows(`captures.received_at, captures.id`, `received_at, id`, "captures", filter.Cursor)
	builder.orderBy(`captures.received_at DESC, captures.id DESC`)

	query, args := builder.page(limit)

	return scanRows(ctx, s.db, "captures", query, args, scanCaptureRow)
}

func (s *Store) UpdateCapture(ctx context.Context, capture entity.Capture) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.UpdateCapture")
	defer endSpan()

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		if err := updateCaptureRow(ctx, tx, capture); err != nil {
			return err
		}

		return appendAudit(ctx, tx, auditRecord{
			Kind:   constant.AuditEntityCapture,
			ID:     capture.ID,
			Ref:    capture.Ref,
			Action: auditActionOf(capture.Status),
			To:     entity.CaptureChanged{Status: capture.Status, ResolvedEntryRef: capture.ResolvedEntryRef},
		})
	})
	if err != nil {
		return entity.Capture{}, err
	}

	return capture, nil
}

func (s *Store) UpdateCaptureIfUnresolved(
	ctx context.Context,
	capture entity.Capture,
) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.UpdateCaptureIfUnresolved")
	defer endSpan()

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		var status string
		if scanErr := tx.QueryRowContext(ctx,
			`SELECT status FROM captures WHERE id = ?`, capture.ID,
		).Scan(&status); scanErr != nil {
			if errors.Is(scanErr, sql.ErrNoRows) {
				return fmt.Errorf("%w: capture %d", entity.ErrNotFound, capture.ID)
			}

			return fmt.Errorf("capture status: %w", scanErr)
		}

		switch status {
		case constant.CaptureStatusPending, constant.CaptureStatusFailed, constant.CaptureStatusExtracting:
		default:
			return fmt.Errorf("%w: %s", entity.ErrCaptureResolved, status)
		}

		if err := updateCaptureRow(ctx, tx, capture); err != nil {
			return err
		}

		if err := updateCapturePayload(ctx, tx, capture); err != nil {
			return err
		}

		return appendAudit(ctx, tx, auditRecord{
			Kind:   constant.AuditEntityCapture,
			ID:     capture.ID,
			Ref:    capture.Ref,
			Action: auditActionOf(capture.Status),
			To:     entity.CaptureChanged{Status: capture.Status, ResolvedEntryRef: capture.ResolvedEntryRef},
		})
	})
	if err != nil {
		return entity.Capture{}, err
	}

	return capture, nil
}

func (s *Store) Approve(
	ctx context.Context,
	capture entity.Capture,
	entry entity.Entry,
) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ApproveCapture")
	defer endSpan()

	if err := entity.CheckZeroSum(entry.Postings); err != nil {
		return entity.Entry{}, err
	}

	createdAt := entry.CreatedAt
	if createdAt.IsZero() {
		createdAt = time.Now().UTC()
	}

	entryRef := uuid.New()

	var entryID int64

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		var status string
		if scanErr := tx.QueryRowContext(ctx,
			`SELECT status FROM captures WHERE id = ?`, capture.ID,
		).Scan(&status); scanErr != nil {
			return fmt.Errorf("capture status: %w", scanErr)
		}

		switch status {
		case constant.CaptureStatusPending, constant.CaptureStatusFailed, constant.CaptureStatusExtracting:
		default:
			return fmt.Errorf("%w: %s", entity.ErrCaptureResolved, status)
		}

		capture.Status = constant.CaptureStatusApproved

		id, insertErr := insertEntryRow(ctx, tx, entry, entryRef, createdAt)
		if insertErr != nil {
			return insertErr
		}

		entryID = id
		capture.ResolvedEntryRef = entryRef

		if auditErr := appendAudit(ctx, tx, entryCreatedRecord(entry, id, entryRef)); auditErr != nil {
			return auditErr
		}

		if updateErr := updateCaptureRow(ctx, tx, capture); updateErr != nil {
			return updateErr
		}

		return appendAudit(ctx, tx, auditRecord{
			Kind:   constant.AuditEntityCapture,
			ID:     capture.ID,
			Ref:    capture.Ref,
			Action: constant.AuditActionApprove,
			To:     entity.CaptureChanged{Status: capture.Status, ResolvedEntryRef: entryRef},
		})
	})
	if err != nil {
		return entity.Entry{}, err
	}

	entry.ID = entryID
	entry.Ref = entryRef
	entry.CreatedAt = createdAt

	return entry, nil
}

func updateCaptureRow(ctx context.Context, tx *sql.Tx, capture entity.Capture) error {
	res, err := tx.ExecContext(ctx, `
		UPDATE captures SET
			status = ?, extraction_job_ref = ?, extraction_rail = ?,
			extraction_model = ?, resolved_entry_ref = ?, resolution_note = ?,
			resolved_at = ?
		WHERE id = ?`,
		capture.Status,
		nullString(capture.JobRef),
		nullString(capture.ExtractionRail),
		nullString(capture.ExtractionModel),
		nullString(capture.ResolvedEntryRef),
		nullString(capture.ResolutionNote),
		nullTime(capture.ResolvedAt),
		capture.ID,
	)
	if err != nil {
		return fmt.Errorf("update capture: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("capture rows: %w", err)
	}

	if affected == 0 {
		return fmt.Errorf("%w: capture %d", entity.ErrNotFound, capture.ID)
	}

	return nil
}

func updateCapturePayload(ctx context.Context, tx *sql.Tx, capture entity.Capture) error {
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO capture_payloads
			(ref, capture_ref, raw_text, draft_json, extraction_error)
		VALUES (?, ?, ?, ?, ?)
		ON CONFLICT(capture_ref) DO UPDATE SET
			draft_json = COALESCE(excluded.draft_json, capture_payloads.draft_json),
			extraction_error = excluded.extraction_error
		WHERE excluded.raw_text IS NOT NULL OR excluded.draft_json IS NOT NULL
		   OR excluded.extraction_error IS NOT NULL`,
		uuid.New(), capture.Ref,
		nullString(capture.RawText),
		nullString(capture.DraftJSON),
		nullString(capture.ExtractionError),
	); err != nil {
		return fmt.Errorf("update capture payload: %w", err)
	}

	return nil
}

func (s *Store) scanCapture(ctx context.Context, row *sql.Row) (entity.Capture, bool, error) {
	_ = ctx

	capture, err := scanCaptureRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Capture{}, false, nil
	}

	if err != nil {
		return entity.Capture{}, false, err
	}

	return capture, true, nil
}

func scanCaptureRow(scanner rowScanner) (entity.Capture, error) {
	var (
		capture     entity.Capture
		clientID    sql.NullString
		groupLabel  sql.NullString
		artifact    sql.NullString
		rawText     sql.NullString
		draft       sql.NullString
		extractErr  sql.NullString
		jobRef      sql.NullString
		rail        sql.NullString
		model       sql.NullString
		resolvedRf  sql.NullString
		resolvedNt  sql.NullString
		receivedRaw string
		resolvedRaw sql.NullString
	)

	err := scanner.Scan(
		&capture.ID, &capture.Ref, &capture.Kind, &capture.Status, &clientID, &capture.DedupeKey,
		&groupLabel, &artifact, &rawText, &draft, &extractErr, &jobRef, &rail, &model,
		&resolvedRf, &resolvedNt, &receivedRaw, &resolvedRaw,
	)
	if err != nil {
		return entity.Capture{}, err
	}

	capture.IdempotencyKey = clientID.String
	capture.GroupLabel = groupLabel.String
	capture.ArtifactHash = artifact.String
	capture.RawText = rawText.String
	capture.DraftJSON = draft.String
	capture.ExtractionError = extractErr.String
	capture.JobRef = jobRef.String
	capture.ExtractionRail = rail.String
	capture.ExtractionModel = model.String
	capture.ResolutionNote = resolvedNt.String

	capture.ResolvedEntryRef = resolvedRf.String

	if capture.ReceivedAt, err = time.Parse(constant.TimestampLayout, receivedRaw); err != nil {
		return entity.Capture{}, fmt.Errorf("received_at %q: %w", receivedRaw, err)
	}

	if resolvedRaw.Valid {
		at, parseErr := time.Parse(constant.TimestampLayout, resolvedRaw.String)
		if parseErr != nil {
			return entity.Capture{}, fmt.Errorf("resolved_at %q: %w", resolvedRaw.String, parseErr)
		}

		capture.ResolvedAt = &at
	}

	return capture, nil
}

func clampLimit(limit int) int {
	const (
		defaultLimit = 50
		maxLimit     = 200
	)

	switch {
	case limit <= 0:
		return defaultLimit
	case limit > maxLimit:
		return maxLimit
	default:
		return limit
	}
}

// ClaimExtraction takes one capture for submission before the rail is called, so the
// request that stored the document and the worker's sweep cannot send it twice.
func (s *Store) ClaimExtraction(ctx context.Context, ref string) (entity.Capture, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ClaimExtraction")
	defer endSpan()

	capture, found, err := s.CaptureByRef(ctx, ref)
	if err != nil || !found {
		return entity.Capture{}, false, err
	}

	claimed := false

	changeErr := withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		result, execErr := tx.ExecContext(ctx, `UPDATE captures SET status = ?
			WHERE id = ? AND status = ? AND COALESCE(extraction_job_ref, '') = ''`,
			constant.CaptureStatusExtracting, capture.ID, constant.CaptureStatusPending)
		if execErr != nil {
			return auditRecord{}, fmt.Errorf("claim capture: %w", execErr)
		}

		affected, affectedErr := result.RowsAffected()
		if affectedErr != nil {
			return auditRecord{}, fmt.Errorf("claim capture: %w", affectedErr)
		}

		claimed = affected == 1

		return auditRecord{
			Kind:   constant.AuditEntityCapture,
			ID:     capture.ID,
			Ref:    capture.Ref,
			Action: constant.AuditActionUpdate,
			To:     entity.CaptureChanged{Status: constant.CaptureStatusExtracting},
		}, nil
	})
	if changeErr != nil {
		return entity.Capture{}, false, changeErr
	}

	if !claimed {
		return capture, false, nil
	}

	capture.Status = constant.CaptureStatusExtracting

	return capture, true, nil
}

// ClaimExtractions is the worker's sweep: a capture that carries an artifact and has never been
// submitted, plus one whose claim outlived the window, which is a request that died before the
// rail answered.
func (s *Store) ClaimExtractions(ctx context.Context, limit int) ([]entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ClaimExtractions")
	defer endSpan()

	staleBefore := time.Now().UTC().Add(-constant.ExtractionClaimStale).Format(constant.TimestampLayout)

	return scanRows(ctx, s.db, "captures to extract", `SELECT `+captureColumns+` FROM captures `+captureJoin+`
		WHERE COALESCE(captures.extraction_job_ref, '') = ''
		  AND (captures.status = ?
		       OR (captures.status = ? AND captures.received_at < ?))
		  AND (EXISTS (SELECT 1 FROM artifacts a
		              WHERE a.capture_ref = captures.ref AND a.deleted_at IS NULL)
		       OR COALESCE(p.raw_text, '') <> '')
		ORDER BY captures.id ASC LIMIT ?`,
		[]any{
			constant.CaptureStatusPending,
			constant.CaptureStatusExtracting,
			staleBefore,
			clampLimit(limit),
		}, scanCaptureRow)
}

// ClaimPolls is the second half: a capture the rail already accepted, waiting for its answer.
func (s *Store) ClaimPolls(ctx context.Context, limit int) ([]entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ClaimPolls")
	defer endSpan()

	return scanRows(ctx, s.db, "captures to poll", `SELECT `+captureColumns+` FROM captures `+captureJoin+`
		WHERE captures.status = ? AND COALESCE(captures.extraction_job_ref, '') <> ''
		ORDER BY captures.id ASC LIMIT ?`,
		[]any{constant.CaptureStatusExtracting, clampLimit(limit)}, scanCaptureRow)
}

// AnyExtractingOnRail answers whether a provider still owns an in-flight poll, which is what
// keeps its saved credential from being removed mid-job.
func (s *Store) AnyExtractingOnRail(ctx context.Context, rail string) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AnyExtractingOnRail")
	defer endSpan()

	var exists int

	if err := s.db.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM captures
		WHERE status = ? AND extraction_rail = ?)`,
		constant.CaptureStatusExtracting, rail).Scan(&exists); err != nil {
		return false, fmt.Errorf("extracting captures on rail: %w", err)
	}

	return exists == 1, nil
}

func insertCapturePayload(ctx context.Context, tx *sql.Tx, capture entity.Capture) error {
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO capture_payloads
			(ref, capture_ref, raw_text, draft_json, extraction_error)
		VALUES (?, ?, ?, ?, ?)`,
		uuid.New(), capture.Ref,
		nullString(capture.RawText),
		nullString(capture.DraftJSON),
		nullString(capture.ExtractionError),
	); err != nil {
		return fmt.Errorf("insert capture payload: %w", err)
	}

	return nil
}
