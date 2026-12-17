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

const sessionColumns = `id, ref, user_ref, credential_hash, user_agent, ip, created_at,
	last_used_at, expires_at, revoked_at`

func (s *Store) InsertSession(ctx context.Context, session entity.Session) (entity.Session, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.InsertSession")
	defer endSpan()

	if session.Ref == "" {
		session.Ref = uuid.New()
	}

	if session.CreatedAt.IsZero() {
		session.CreatedAt = time.Now().UTC()
	}

	err := withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		res, execErr := tx.ExecContext(ctx, `
			INSERT INTO sessions (ref, user_ref, credential_hash, user_agent, ip, created_at,
				last_used_at, expires_at, revoked_at)
			VALUES (?, ?, ?, ?, ?, ?, NULL, ?, NULL)`,
			session.Ref,
			session.UserRef,
			session.CredentialHash,
			nullString(session.UserAgent),
			nullString(session.IP),
			session.CreatedAt.Format(constant.TimestampLayout),
			session.ExpiresAt.Format(constant.TimestampLayout),
		)
		if execErr != nil {
			return auditRecord{}, fmt.Errorf("insert session: %w", uniqueViolation(execErr))
		}

		id, idErr := res.LastInsertId()
		if idErr != nil {
			return auditRecord{}, fmt.Errorf("session id: %w", idErr)
		}

		session.ID = id

		return auditRecord{
			Kind:   constant.AuditEntitySession,
			ID:     session.ID,
			Ref:    session.Ref,
			Action: constant.AuditActionSignIn,
			To:     entity.SessionChanged{UserAgent: session.UserAgent},
		}, nil
	})
	if err != nil {
		return entity.Session{}, err
	}

	return session, nil
}

func (s *Store) SessionByDigest(
	ctx context.Context,
	digest string,
) (entity.Session, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SessionByDigest")
	defer endSpan()

	session, err := scanSessionRow(s.db.QueryRowContext(ctx,
		`SELECT `+sessionColumns+` FROM sessions WHERE credential_hash = ?`, digest))
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Session{}, false, nil
	}

	if err != nil {
		return entity.Session{}, false, fmt.Errorf("session by digest: %w", err)
	}

	return session, true, nil
}

func (s *Store) ListSessions(
	ctx context.Context,
	filter entity.SessionFilter,
) ([]entity.Session, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListSessions")
	defer endSpan()

	builder := newList("sessions", sessionColumns)

	builder.before("sessions.id", "sessions", filter.Cursor)
	builder.orderBy("sessions.id DESC")

	query, args := builder.page(clampLimit(filter.Limit))

	return scanRows(ctx, s.db, "sessions", query, args, scanSessionRow)
}

// TouchSession records the last time a device was seen and slides its expiry. It
// is a usage stamp, not a state change, so it appends nothing to the journal.
// The caller decides how often: a write per request would take the write lock on
// every page load.
func (s *Store) TouchSession(
	ctx context.Context,
	ref string,
	at, expiresAt time.Time,
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.TouchSession")
	defer endSpan()

	if _, err := s.db.ExecContext(ctx,
		`UPDATE sessions SET last_used_at = ?, expires_at = ? WHERE ref = ? AND revoked_at IS NULL`,
		at.Format(constant.TimestampLayout), expiresAt.Format(constant.TimestampLayout), ref,
	); err != nil {
		return fmt.Errorf("touch session %q: %w", ref, err)
	}

	return nil
}

func (s *Store) RevokeSession(
	ctx context.Context,
	ref string,
	at time.Time,
) (entity.Session, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.RevokeSession")
	defer endSpan()

	var revoked bool

	err := withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		res, execErr := tx.ExecContext(ctx,
			`UPDATE sessions SET revoked_at = ? WHERE ref = ? AND revoked_at IS NULL`,
			at.Format(constant.TimestampLayout), ref,
		)
		if execErr != nil {
			return auditRecord{}, fmt.Errorf("revoke session: %w", execErr)
		}

		affected, affectedErr := res.RowsAffected()
		if affectedErr != nil {
			return auditRecord{}, fmt.Errorf("revoke session rows: %w", affectedErr)
		}

		if affected == 0 {
			return auditRecord{}, nil
		}

		if _, revokeSubErr := tx.ExecContext(ctx, `
			UPDATE push_subscriptions SET revoked_at = ?
			WHERE session_ref = ? AND revoked_at IS NULL`,
			at.Format(constant.TimestampLayout), ref); revokeSubErr != nil {
			return auditRecord{}, fmt.Errorf("revoke push subscriptions: %w", revokeSubErr)
		}

		revoked = true

		return auditRecord{
			Kind:   constant.AuditEntitySession,
			Ref:    ref,
			Action: constant.AuditActionSignOut,
			To:     entity.SessionChanged{RevokedAt: at.Format(constant.TimestampLayout)},
		}, nil
	})
	if err != nil {
		return entity.Session{}, false, err
	}

	if !revoked {
		return entity.Session{}, false, nil
	}

	session, found, err := s.sessionByRef(ctx, ref)
	if err != nil || !found {
		return entity.Session{}, false, err
	}

	return session, true, nil
}

// RevokeSessions signs one user out everywhere. It is what a password change
// calls, so an old password cannot keep a device signed in.
func (s *Store) RevokeSessions(ctx context.Context, userRef string, at time.Time) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.RevokeSessions")
	defer endSpan()

	var revoked int

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		refs, listErr := liveSessionRefs(ctx, tx, userRef)
		if listErr != nil {
			return listErr
		}

		for _, ref := range refs {
			if _, execErr := tx.ExecContext(ctx,
				`UPDATE sessions SET revoked_at = ? WHERE ref = ?`,
				at.Format(constant.TimestampLayout), ref,
			); execErr != nil {
				return fmt.Errorf("revoke session %q: %w", ref, execErr)
			}

			if _, subErr := tx.ExecContext(ctx, `
				UPDATE push_subscriptions SET revoked_at = ?
				WHERE session_ref = ? AND revoked_at IS NULL`,
				at.Format(constant.TimestampLayout), ref); subErr != nil {
				return fmt.Errorf("revoke push subscriptions for %q: %w", ref, subErr)
			}

			if auditErr := appendAudit(ctx, tx, auditRecord{
				Kind:   constant.AuditEntitySession,
				Ref:    ref,
				Action: constant.AuditActionSignOut,
				To:     entity.SessionChanged{RevokedAt: at.Format(constant.TimestampLayout)},
			}); auditErr != nil {
				return auditErr
			}
		}

		revoked = len(refs)

		return nil
	})
	if err != nil {
		return 0, err
	}

	return revoked, nil
}

func liveSessionRefs(ctx context.Context, tx *sql.Tx, userRef string) ([]string, error) {
	rows, err := tx.QueryContext(ctx,
		`SELECT ref FROM sessions WHERE user_ref = ? AND revoked_at IS NULL ORDER BY id`, userRef)
	if err != nil {
		return nil, fmt.Errorf("live sessions: %w", err)
	}

	defer func() { _ = rows.Close() }()

	refs := make([]string, 0)

	for rows.Next() {
		var ref string
		if scanErr := rows.Scan(&ref); scanErr != nil {
			return nil, fmt.Errorf("scan session ref: %w", scanErr)
		}

		refs = append(refs, ref)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("live sessions: %w", err)
	}

	return refs, nil
}

func (s *Store) sessionByRef(ctx context.Context, ref string) (entity.Session, bool, error) {
	session, err := scanSessionRow(s.db.QueryRowContext(ctx,
		`SELECT `+sessionColumns+` FROM sessions WHERE ref = ?`, ref))
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Session{}, false, nil
	}

	if err != nil {
		return entity.Session{}, false, fmt.Errorf("session %q: %w", ref, err)
	}

	return session, true, nil
}

func scanSessionRow(scanner interface{ Scan(dest ...any) error }) (entity.Session, error) {
	var (
		session    entity.Session
		userAgent  sql.NullString
		ip         sql.NullString
		createdRaw string
		usedRaw    sql.NullString
		expiresRaw string
		revokedRaw sql.NullString
	)

	if err := scanner.Scan(&session.ID, &session.Ref, &session.UserRef, &session.CredentialHash,
		&userAgent, &ip, &createdRaw, &usedRaw, &expiresRaw, &revokedRaw); err != nil {
		return entity.Session{}, err
	}

	session.UserAgent = userAgent.String
	session.IP = ip.String

	var err error

	if session.CreatedAt, err = time.Parse(constant.TimestampLayout, createdRaw); err != nil {
		return entity.Session{}, fmt.Errorf("session created_at %q: %w", createdRaw, err)
	}

	if session.ExpiresAt, err = time.Parse(constant.TimestampLayout, expiresRaw); err != nil {
		return entity.Session{}, fmt.Errorf("session expires_at %q: %w", expiresRaw, err)
	}

	if err := readTimestamp(usedRaw, &session.LastUsedAt); err != nil {
		return entity.Session{}, err
	}

	if err := readTimestamp(revokedRaw, &session.RevokedAt); err != nil {
		return entity.Session{}, err
	}

	return session, nil
}
