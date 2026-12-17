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

const mailMessageColumns = `id, ref, source, message_ref, thread_ref, message_id_header,
	provider_revision, subject, from_address, from_name, snippet, body_text, watch_kind,
	watch_pattern, received_at, observed_at, capture_ref, status, skip_reason, attempts,
	last_error, last_synced_at, superseded_by, content_purged_at`

func (s *Store) InsertMailMessage(
	ctx context.Context,
	message entity.MailMessage,
) (entity.MailMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.InsertMailMessage")
	defer endSpan()

	ref := message.Ref
	if ref == "" {
		ref = uuid.New()
	}

	_, err := s.db.ExecContext(ctx, `
		INSERT INTO mail_messages (ref, source, message_ref, thread_ref, message_id_header,
			provider_revision, subject, from_address, from_name, snippet, body_text, watch_kind,
			watch_pattern, received_at, observed_at, capture_ref, status, skip_reason, attempts,
			last_error, last_synced_at, superseded_by, content_purged_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		ref,
		message.Source,
		message.MessageRef,
		nullString(message.ThreadRef),
		nullString(message.MessageIDHeader),
		nullString(message.ProviderRevision),
		message.Subject,
		message.FromAddress,
		message.FromName,
		message.Snippet,
		message.BodyText,
		message.WatchKind,
		message.WatchPattern,
		message.ReceivedAt.Format(constant.TimestampLayout),
		message.ObservedAt.Format(constant.TimestampLayout),
		nullString(message.CaptureRef),
		message.Status,
		nullString(message.SkipReason),
		message.Attempts,
		nullString(message.LastError),
		nullTimestamp(message.LastSyncedAt),
		nullString(message.SupersededBy),
		nullTime(message.ContentPurgedAt),
	)
	if err != nil {
		return entity.MailMessage{}, fmt.Errorf("insert mail message: %w", err)
	}

	saved, found, err := s.MailMessageByRef(ctx, ref)
	if err != nil {
		return entity.MailMessage{}, err
	}

	if !found {
		return entity.MailMessage{}, fmt.Errorf("%w: mail message %s", entity.ErrNotFound, ref)
	}

	return saved, nil
}

func (s *Store) MailMessageByRef(
	ctx context.Context,
	ref string,
) (entity.MailMessage, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MailMessageByRef")
	defer endSpan()

	return s.scanMailMessage(ctx, `WHERE ref = ?`, ref)
}

func (s *Store) MailMessageBySource(
	ctx context.Context,
	source, messageRef string,
) (entity.MailMessage, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MailMessageBySource")
	defer endSpan()

	return s.scanMailMessage(ctx,
		`WHERE source = ? AND message_ref = ?`, source, messageRef)
}

func (s *Store) UpdateMailMessage(
	ctx context.Context,
	message entity.MailMessage,
) (entity.MailMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.UpdateMailMessage")
	defer endSpan()

	_, err := s.db.ExecContext(ctx, `
		UPDATE mail_messages SET
			provider_revision = ?, subject = ?, from_address = ?, from_name = ?,
			snippet = CASE WHEN content_purged_at IS NOT NULL THEN '' ELSE ? END,
			body_text = CASE WHEN content_purged_at IS NOT NULL THEN '' ELSE ? END,
			watch_kind = ?, watch_pattern = ?, capture_ref = ?, status = ?,
			skip_reason = ?, attempts = ?, last_error = ?, last_synced_at = ?, superseded_by = ?,
			content_purged_at = COALESCE(content_purged_at, ?)
		WHERE ref = ?`,
		nullString(message.ProviderRevision),
		message.Subject,
		message.FromAddress,
		message.FromName,
		message.Snippet,
		message.BodyText,
		message.WatchKind,
		message.WatchPattern,
		nullString(message.CaptureRef),
		message.Status,
		nullString(message.SkipReason),
		message.Attempts,
		nullString(message.LastError),
		nullTimestamp(message.LastSyncedAt),
		nullString(message.SupersededBy),
		nullTime(message.ContentPurgedAt),
		message.Ref,
	)
	if err != nil {
		return entity.MailMessage{}, fmt.Errorf("update mail message: %w", err)
	}

	saved, found, err := s.MailMessageByRef(ctx, message.Ref)
	if err != nil {
		return entity.MailMessage{}, err
	}

	if !found {
		return entity.MailMessage{}, fmt.Errorf("%w: mail message %s", entity.ErrNotFound,
			message.Ref)
	}

	return saved, nil
}

// PurgeMailBody drops the words of one mail once its retention window has passed. The row, its
// status and the capture it points at stay: a mail is evidence of what arrived, not a document.
func (s *Store) PurgeMailBody(ctx context.Context, ref string, at time.Time) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.PurgeMailBody")
	defer endSpan()

	result, err := s.db.ExecContext(ctx, `
		UPDATE mail_messages SET snippet = '', body_text = '', content_purged_at = ?
		WHERE ref = ? AND content_purged_at IS NULL`,
		at.Format(constant.TimestampLayout), ref)
	if err != nil {
		return false, fmt.Errorf("purge mail body: %w", err)
	}

	affected, err := result.RowsAffected()
	if err != nil {
		return false, fmt.Errorf("purge mail body: %w", err)
	}

	return affected > 0, nil
}

func (s *Store) scanMailMessage(
	ctx context.Context,
	clause string,
	args ...any,
) (entity.MailMessage, bool, error) {
	query := `SELECT ` + mailMessageColumns + ` FROM mail_messages ` + clause

	message, err := scanMailMessageRow(s.db.QueryRowContext(ctx, query, args...))
	if errors.Is(err, sql.ErrNoRows) {
		return entity.MailMessage{}, false, nil
	}

	if err != nil {
		return entity.MailMessage{}, false, err
	}

	return message, true, nil
}

// KnownMailRefs answers which provider handles the instance already stored, so a poll reads the
// bodies of the new ones only.
func (s *Store) KnownMailRefs(
	ctx context.Context,
	source string,
	refs []string,
) (map[string]bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.KnownMailRefs")
	defer endSpan()

	known := map[string]bool{}

	if len(refs) == 0 {
		return known, nil
	}

	//nolint:gosec // G202: placeholders() emits only "?" and commas, never caller text
	query := `SELECT message_ref FROM mail_messages WHERE source = ? AND message_ref IN (` +
		placeholders(len(refs)) + `)`

	args := make([]any, 0, len(refs)+1)
	args = append(args, source)

	for _, ref := range refs {
		args = append(args, ref)
	}

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("select known mail refs: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var ref string
		if scanErr := rows.Scan(&ref); scanErr != nil {
			return nil, fmt.Errorf("scan known mail ref: %w", scanErr)
		}

		known[ref] = true
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate known mail refs: %w", err)
	}

	return known, nil
}

// ExpiredMailBodies names the rows whose retention window has passed and whose words are
// still there, so the worker purges exactly what it must and nothing twice.
func (s *Store) ExpiredMailBodies(
	ctx context.Context,
	before time.Time,
	limit int,
) ([]entity.MailMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ExpiredMailBodies")
	defer endSpan()

	query := `SELECT ` + mailMessageColumns + ` FROM mail_messages
		WHERE content_purged_at IS NULL AND received_at < ?
		ORDER BY id ASC LIMIT ?`

	return scanRows(ctx, s.db, "expired mail bodies", query,
		[]any{before.UTC().Format(constant.TimestampLayout), clampLimit(limit)},
		scanMailMessageRow)
}

func (s *Store) ListMailMessages(
	ctx context.Context,
	filter entity.MailMessageFilter,
) ([]entity.MailMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListMailMessages")
	defer endSpan()

	builder := newList("mail_messages", mailMessageColumns)

	builder.eq("source", filter.Source)
	builder.eq("status", filter.Status)

	if !filter.Since.IsZero() {
		builder.gte("received_at", filter.Since.UTC().Format(constant.TimestampLayout))
	}

	builder.contains(
		[]string{"subject", "from_address", "from_name", "snippet", "body_text"},
		filter.Search)
	builder.contains([]string{"from_address", "from_name"}, filter.From)
	builder.eq("watch_pattern", filter.Watch)
	builder.beforeDay("received_at", "id", "mail_messages", filter.Cursor)
	builder.orderBy("received_at DESC, id DESC")

	query, args := builder.page(clampLimit(filter.Limit))

	return scanRows(ctx, s.db, "mail messages", query, args, scanMailMessageRow)
}

func scanMailMessageRow(rows interface{ Scan(dest ...any) error }) (entity.MailMessage, error) {
	var (
		message      entity.MailMessage
		thread       sql.NullString
		messageID    sql.NullString
		revision     sql.NullString
		receivedAt   string
		observedAt   string
		captureRef   sql.NullString
		skipReason   sql.NullString
		lastError    sql.NullString
		lastSyncedAt sql.NullString
		supersededBy sql.NullString
		purgedAt     sql.NullString
	)

	err := rows.Scan(&message.ID, &message.Ref, &message.Source, &message.MessageRef, &thread,
		&messageID, &revision, &message.Subject, &message.FromAddress, &message.FromName,
		&message.Snippet, &message.BodyText, &message.WatchKind, &message.WatchPattern,
		&receivedAt, &observedAt, &captureRef, &message.Status, &skipReason, &message.Attempts,
		&lastError, &lastSyncedAt, &supersededBy, &purgedAt)
	if err != nil {
		return entity.MailMessage{}, fmt.Errorf("scan mail message: %w", err)
	}

	message.ThreadRef = thread.String
	message.MessageIDHeader = messageID.String
	message.ProviderRevision = revision.String
	message.SkipReason = skipReason.String
	message.LastError = lastError.String
	message.SupersededBy = supersededBy.String

	if captureRef.Valid {
		message.CaptureRef = captureRef.String
	}

	var parseErr error

	if message.ReceivedAt, parseErr = parseTimestamp("received_at", receivedAt); parseErr != nil {
		return entity.MailMessage{}, parseErr
	}

	if message.ObservedAt, parseErr = parseTimestamp("observed_at", observedAt); parseErr != nil {
		return entity.MailMessage{}, parseErr
	}

	if lastSyncedAt.String != "" {
		if message.LastSyncedAt, parseErr = nullableTimestamp("last_synced_at",
			lastSyncedAt.String); parseErr != nil {
			return entity.MailMessage{}, parseErr
		}
	}

	if purgedAt.String != "" {
		at, parseAtErr := nullableTimestamp("content_purged_at", purgedAt.String)
		if parseAtErr != nil {
			return entity.MailMessage{}, parseAtErr
		}

		message.ContentPurgedAt = &at
	}

	return message, nil
}
