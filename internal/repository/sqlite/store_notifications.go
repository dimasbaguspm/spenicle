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

const (
	pushSubscriptionColumns = `id, ref, session_ref, endpoint_hash, secrets, created_at,
		last_success_at, revoked_at`

	notificationPreferenceColumns = `id, ref, kind, enabled, updated_at`

	notificationDeliveryColumns = `id, ref, subscription_ref, kind, dedupe_key, payload,
		status, attempts, available_at, expires_at, claimed_at, last_error, created_at,
		finished_at`
)

func (s *Store) UpsertPushSubscription(
	ctx context.Context,
	subscription entity.PushSubscription,
	now time.Time,
) (entity.PushSubscription, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.UpsertPushSubscription")
	defer endSpan()

	if subscription.Ref == "" {
		subscription.Ref = uuid.New()
	}

	if subscription.CreatedAt.IsZero() {
		subscription.CreatedAt = now
	}

	var (
		saved   entity.PushSubscription
		created bool
	)

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		existing, found, findErr := scanPushSubscription(tx.QueryRowContext(ctx,
			`SELECT `+pushSubscriptionColumns+` FROM push_subscriptions WHERE endpoint_hash = ?`,
			subscription.EndpointHash))
		if findErr != nil {
			return findErr
		}

		if found {
			if existing.SessionRef == subscription.SessionRef && existing.RevokedAt == nil {
				saved = existing

				return nil
			}

			reactivated, reactivateErr := reactivatePushSubscription(ctx, tx, existing, subscription)
			if reactivateErr != nil {
				return reactivateErr
			}

			saved = reactivated

			return nil
		}

		inserted, insertErr := insertPushSubscription(ctx, tx, subscription)
		if insertErr != nil {
			return insertErr
		}

		saved = inserted
		created = true

		return nil
	})
	if err != nil {
		return entity.PushSubscription{}, false, err
	}

	return saved, created, nil
}

func reactivatePushSubscription(
	ctx context.Context,
	tx *sql.Tx,
	existing, subscription entity.PushSubscription,
) (entity.PushSubscription, error) {
	if _, err := tx.ExecContext(ctx, `
		UPDATE push_subscriptions
		SET session_ref = ?, secrets = ?, revoked_at = NULL
		WHERE ref = ?`,
		subscription.SessionRef, subscription.Secrets, existing.Ref); err != nil {
		return entity.PushSubscription{}, fmt.Errorf("reactivate push subscription: %w", err)
	}

	existing.SessionRef = subscription.SessionRef
	existing.Secrets = subscription.Secrets
	existing.RevokedAt = nil

	if err := appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityPushSubscription,
		ID:     existing.ID,
		Ref:    existing.Ref,
		Action: constant.AuditActionUpdate,
		To:     entity.PushSubscriptionChanged{},
	}); err != nil {
		return entity.PushSubscription{}, err
	}

	return existing, nil
}

func insertPushSubscription(
	ctx context.Context,
	tx *sql.Tx,
	subscription entity.PushSubscription,
) (entity.PushSubscription, error) {
	res, err := tx.ExecContext(ctx, `
		INSERT INTO push_subscriptions (ref, session_ref, endpoint_hash, secrets, created_at)
		VALUES (?, ?, ?, ?, ?)`,
		subscription.Ref,
		subscription.SessionRef,
		subscription.EndpointHash,
		subscription.Secrets,
		subscription.CreatedAt.UTC().Format(constant.TimestampLayout),
	)
	if err != nil {
		return entity.PushSubscription{}, fmt.Errorf("insert push subscription: %w", uniqueViolation(err))
	}

	id, err := res.LastInsertId()
	if err != nil {
		return entity.PushSubscription{}, fmt.Errorf("push subscription id: %w", err)
	}

	subscription.ID = id
	subscription.RevokedAt = nil

	if err := appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityPushSubscription,
		ID:     subscription.ID,
		Ref:    subscription.Ref,
		Action: constant.AuditActionCreate,
		To:     entity.PushSubscriptionChanged{},
	}); err != nil {
		return entity.PushSubscription{}, err
	}

	return subscription, nil
}

func (s *Store) PushSubscriptionByRef(
	ctx context.Context,
	ref string,
) (entity.PushSubscription, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.PushSubscriptionByRef")
	defer endSpan()

	return scanPushSubscription(s.db.QueryRowContext(ctx,
		`SELECT `+pushSubscriptionColumns+` FROM push_subscriptions WHERE ref = ?`, ref))
}

func (s *Store) TouchPushSubscription(ctx context.Context, ref string, at time.Time) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.TouchPushSubscription")
	defer endSpan()

	return s.updateNotification(ctx, `
		UPDATE push_subscriptions SET last_success_at = ?
		WHERE ref = ? AND revoked_at IS NULL`,
		at.UTC().Format(constant.TimestampLayout), ref)
}

func (s *Store) RevokePushSubscription(
	ctx context.Context,
	ref string,
	at time.Time,
) (entity.PushSubscription, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.RevokePushSubscription")
	defer endSpan()

	var (
		saved entity.PushSubscription
		found bool
	)

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		current, exists, findErr := scanPushSubscription(tx.QueryRowContext(ctx,
			`SELECT `+pushSubscriptionColumns+` FROM push_subscriptions WHERE ref = ?`, ref))
		if findErr != nil {
			return findErr
		}

		if !exists {
			return nil
		}

		found = true
		saved = current

		if current.RevokedAt != nil {
			return nil
		}

		if _, execErr := tx.ExecContext(ctx, `
			UPDATE push_subscriptions SET revoked_at = ? WHERE ref = ? AND revoked_at IS NULL`,
			at.UTC().Format(constant.TimestampLayout), ref); execErr != nil {
			return fmt.Errorf("revoke push subscription: %w", execErr)
		}

		revokedAt := at
		saved.RevokedAt = &revokedAt

		return appendAudit(ctx, tx, auditRecord{
			Kind:   constant.AuditEntityPushSubscription,
			ID:     saved.ID,
			Ref:    saved.Ref,
			Action: constant.AuditActionRevoke,
			To: entity.PushSubscriptionChanged{
				RevokedAt: at.UTC().Format(constant.TimestampLayout),
			},
		})
	})
	if err != nil {
		return entity.PushSubscription{}, false, err
	}

	return saved, found, nil
}

func (s *Store) ListActivePushSubscriptions(
	ctx context.Context,
	sessionRef string,
) ([]entity.PushSubscription, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListActivePushSubscriptions")
	defer endSpan()

	rows, err := s.db.QueryContext(ctx, `
		SELECT `+pushSubscriptionColumns+` FROM push_subscriptions
		WHERE revoked_at IS NULL
		  AND session_ref IN (SELECT ref FROM sessions WHERE revoked_at IS NULL)
		  AND (? = '' OR session_ref = ?)
		ORDER BY id`,
		sessionRef, sessionRef)
	if err != nil {
		return nil, fmt.Errorf("select push subscriptions: %w", err)
	}

	defer func() { _ = rows.Close() }()

	out := make([]entity.PushSubscription, 0)

	for rows.Next() {
		subscription, _, scanErr := scanPushSubscription(rows)
		if scanErr != nil {
			return nil, scanErr
		}

		out = append(out, subscription)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate push subscriptions: %w", err)
	}

	return out, nil
}

func scanPushSubscription(
	scanner interface{ Scan(dest ...any) error },
) (entity.PushSubscription, bool, error) {
	var (
		subscription entity.PushSubscription
		createdRaw   string
		lastUsedRaw  sql.NullString
		revokedRaw   sql.NullString
	)

	err := scanner.Scan(
		&subscription.ID,
		&subscription.Ref,
		&subscription.SessionRef,
		&subscription.EndpointHash,
		&subscription.Secrets,
		&createdRaw,
		&lastUsedRaw,
		&revokedRaw,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.PushSubscription{}, false, nil
	}

	if err != nil {
		return entity.PushSubscription{}, false, fmt.Errorf("scan push subscription: %w", err)
	}

	created, err := parseTimestamp("created_at", createdRaw)
	if err != nil {
		return entity.PushSubscription{}, false, err
	}

	subscription.CreatedAt = created

	if err := readTimestamp(lastUsedRaw, &subscription.LastSuccessAt); err != nil {
		return entity.PushSubscription{}, false, err
	}

	if err := readTimestamp(revokedRaw, &subscription.RevokedAt); err != nil {
		return entity.PushSubscription{}, false, err
	}

	return subscription, true, nil
}

func (s *Store) ListNotificationPreferences(
	ctx context.Context,
) ([]entity.NotificationPreference, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListNotificationPreferences")
	defer endSpan()

	rows, err := s.db.QueryContext(ctx,
		`SELECT `+notificationPreferenceColumns+` FROM notification_preferences ORDER BY kind`)
	if err != nil {
		return nil, fmt.Errorf("select notification preferences: %w", err)
	}

	defer func() { _ = rows.Close() }()

	out := make([]entity.NotificationPreference, 0)

	for rows.Next() {
		preference, _, scanErr := scanNotificationPreference(rows)
		if scanErr != nil {
			return nil, scanErr
		}

		out = append(out, preference)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate notification preferences: %w", err)
	}

	return out, nil
}

func (s *Store) SaveNotificationPreference(
	ctx context.Context,
	preference entity.NotificationPreference,
) (entity.NotificationPreference, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SaveNotificationPreference")
	defer endSpan()

	if preference.Ref == "" {
		preference.Ref = uuid.New()
	}

	var saved entity.NotificationPreference

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		existing, found, findErr := scanNotificationPreference(tx.QueryRowContext(ctx,
			`SELECT `+notificationPreferenceColumns+` FROM notification_preferences WHERE kind = ?`,
			preference.Kind))
		if findErr != nil {
			return findErr
		}

		if found {
			if existing.Enabled == preference.Enabled {
				saved = existing

				return nil
			}

			updated, updateErr := updateNotificationPreference(ctx, tx, existing, preference)
			if updateErr != nil {
				return updateErr
			}

			saved = updated

			return nil
		}

		inserted, insertErr := insertNotificationPreference(ctx, tx, preference)
		if insertErr != nil {
			return insertErr
		}

		saved = inserted

		return nil
	})
	if err != nil {
		return entity.NotificationPreference{}, err
	}

	return saved, nil
}

func updateNotificationPreference(
	ctx context.Context,
	tx *sql.Tx,
	existing, preference entity.NotificationPreference,
) (entity.NotificationPreference, error) {
	if _, err := tx.ExecContext(ctx, `
		UPDATE notification_preferences SET enabled = ?, updated_at = ? WHERE ref = ?`,
		preference.Enabled,
		preference.UpdatedAt.UTC().Format(constant.TimestampLayout),
		existing.Ref,
	); err != nil {
		return entity.NotificationPreference{}, fmt.Errorf("update notification preference: %w", err)
	}

	existing.Enabled = preference.Enabled
	existing.UpdatedAt = preference.UpdatedAt

	if err := appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityNotificationPreference,
		ID:     existing.ID,
		Ref:    existing.Ref,
		Action: constant.AuditActionUpdate,
		To: entity.NotificationPreferenceChanged{
			Kind:    existing.Kind,
			Enabled: existing.Enabled,
		},
	}); err != nil {
		return entity.NotificationPreference{}, err
	}

	return existing, nil
}

func insertNotificationPreference(
	ctx context.Context,
	tx *sql.Tx,
	preference entity.NotificationPreference,
) (entity.NotificationPreference, error) {
	res, err := tx.ExecContext(ctx, `
		INSERT INTO notification_preferences (ref, kind, enabled, updated_at)
		VALUES (?, ?, ?, ?)`,
		preference.Ref,
		preference.Kind,
		preference.Enabled,
		preference.UpdatedAt.UTC().Format(constant.TimestampLayout),
	)
	if err != nil {
		return entity.NotificationPreference{}, fmt.Errorf(
			"insert notification preference: %w", uniqueViolation(err),
		)
	}

	id, err := res.LastInsertId()
	if err != nil {
		return entity.NotificationPreference{}, fmt.Errorf("notification preference id: %w", err)
	}

	preference.ID = id

	if err := appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityNotificationPreference,
		ID:     preference.ID,
		Ref:    preference.Ref,
		Action: constant.AuditActionCreate,
		To: entity.NotificationPreferenceChanged{
			Kind:    preference.Kind,
			Enabled: preference.Enabled,
		},
	}); err != nil {
		return entity.NotificationPreference{}, err
	}

	return preference, nil
}

func scanNotificationPreference(
	scanner interface{ Scan(dest ...any) error },
) (entity.NotificationPreference, bool, error) {
	var (
		preference entity.NotificationPreference
		updatedRaw string
	)

	err := scanner.Scan(
		&preference.ID,
		&preference.Ref,
		&preference.Kind,
		&preference.Enabled,
		&updatedRaw,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.NotificationPreference{}, false, nil
	}

	if err != nil {
		return entity.NotificationPreference{}, false, fmt.Errorf("scan notification preference: %w", err)
	}

	updated, err := parseTimestamp("updated_at", updatedRaw)
	if err != nil {
		return entity.NotificationPreference{}, false, err
	}

	preference.UpdatedAt = updated

	return preference, true, nil
}

func (s *Store) LatestTestCreatedAt(
	ctx context.Context,
	sessionRef string,
) (time.Time, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.LatestTestCreatedAt")
	defer endSpan()

	var raw string

	err := s.db.QueryRowContext(ctx, `
		SELECT outbox.created_at
		FROM notification_outbox AS outbox
		JOIN push_subscriptions AS subscriptions ON subscriptions.ref = outbox.subscription_ref
		WHERE subscriptions.session_ref = ? AND outbox.kind = ?
		ORDER BY outbox.id DESC LIMIT 1`,
		sessionRef, constant.NotificationKindTest).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return time.Time{}, false, nil
	}

	if err != nil {
		return time.Time{}, false, fmt.Errorf("latest test notification: %w", err)
	}

	created, err := parseTimestamp("created_at", raw)
	if err != nil {
		return time.Time{}, false, err
	}

	return created, true, nil
}

func (s *Store) EnqueueNotificationDeliveries(
	ctx context.Context,
	deliveries []entity.NotificationDelivery,
) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.EnqueueNotificationDeliveries")
	defer endSpan()

	if len(deliveries) == 0 {
		return 0, nil
	}

	inserted := 0

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		for _, delivery := range deliveries {
			if delivery.Ref == "" {
				delivery.Ref = uuid.New()
			}

			res, execErr := tx.ExecContext(ctx, `
				INSERT INTO notification_outbox
					(ref, subscription_ref, kind, dedupe_key, payload, status, attempts,
					 available_at, expires_at, created_at)
				VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
				ON CONFLICT (dedupe_key, subscription_ref) DO NOTHING`,
				delivery.Ref,
				delivery.SubscriptionRef,
				delivery.Kind,
				delivery.DedupeKey,
				delivery.Payload,
				constant.NotificationStatusQueued,
				delivery.AvailableAt.UTC().Format(constant.TimestampLayout),
				delivery.ExpiresAt.UTC().Format(constant.TimestampLayout),
				delivery.CreatedAt.UTC().Format(constant.TimestampLayout),
			)
			if execErr != nil {
				return fmt.Errorf("enqueue notification: %w", execErr)
			}

			affected, rowsErr := res.RowsAffected()
			if rowsErr != nil {
				return fmt.Errorf("enqueue notification rows: %w", rowsErr)
			}

			inserted += int(affected)
		}

		return nil
	})
	if err != nil {
		return 0, err
	}

	return inserted, nil
}

func (s *Store) ClaimDueNotifications(
	ctx context.Context,
	now, staleBefore time.Time,
	limit int,
) ([]entity.NotificationDelivery, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ClaimDueNotifications")
	defer endSpan()

	nowRaw := now.UTC().Format(constant.TimestampLayout)
	staleRaw := staleBefore.UTC().Format(constant.TimestampLayout)
	due := make([]entity.NotificationDelivery, 0)

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		if err := expireAndRequeueNotifications(ctx, tx, nowRaw, staleRaw); err != nil {
			return err
		}

		candidates, candidatesErr := dueNotificationCandidates(ctx, tx, nowRaw, limit)
		if candidatesErr != nil {
			return candidatesErr
		}

		claimed, claimErr := claimCandidates(ctx, tx, candidates, now)
		if claimErr != nil {
			return claimErr
		}

		due = claimed

		return nil
	})
	if err != nil {
		return nil, err
	}

	return due, nil
}

func expireAndRequeueNotifications(ctx context.Context, tx *sql.Tx, nowRaw, staleRaw string) error {
	if _, err := tx.ExecContext(ctx, `
		UPDATE notification_outbox
		SET status = ?, claimed_at = NULL, finished_at = ?, last_error = 'expired'
		WHERE status IN (?, ?) AND expires_at <= ?`,
		constant.NotificationStatusExpired, nowRaw,
		constant.NotificationStatusQueued, constant.NotificationStatusSending, nowRaw,
	); err != nil {
		return fmt.Errorf("expire notifications: %w", err)
	}

	if _, err := tx.ExecContext(ctx, `
		UPDATE notification_outbox
		SET status = ?, claimed_at = NULL
		WHERE status = ? AND claimed_at IS NOT NULL AND claimed_at <= ?`,
		constant.NotificationStatusQueued,
		constant.NotificationStatusSending,
		staleRaw,
	); err != nil {
		return fmt.Errorf("requeue stale notifications: %w", err)
	}

	return nil
}

func claimCandidates(
	ctx context.Context,
	tx *sql.Tx,
	candidates []entity.NotificationDelivery,
	now time.Time,
) ([]entity.NotificationDelivery, error) {
	nowRaw := now.UTC().Format(constant.TimestampLayout)
	claimed := make([]entity.NotificationDelivery, 0, len(candidates))

	for _, delivery := range candidates {
		res, err := tx.ExecContext(ctx, `
			UPDATE notification_outbox
			SET status = ?, claimed_at = ?, attempts = attempts + 1
			WHERE id = ? AND status = ?`,
			constant.NotificationStatusSending,
			nowRaw,
			delivery.ID,
			constant.NotificationStatusQueued,
		)
		if err != nil {
			return nil, fmt.Errorf("claim notification: %w", err)
		}

		affected, rowsErr := res.RowsAffected()
		if rowsErr != nil {
			return nil, fmt.Errorf("claim notification rows: %w", rowsErr)
		}

		if affected == 0 {
			continue
		}

		claimedAt := now
		delivery.Status = constant.NotificationStatusSending
		delivery.Attempts++
		delivery.ClaimedAt = &claimedAt
		claimed = append(claimed, delivery)
	}

	return claimed, nil
}

func scanNotificationDelivery(
	scanner interface{ Scan(dest ...any) error },
) (entity.NotificationDelivery, error) {
	var (
		delivery    entity.NotificationDelivery
		available   string
		expires     string
		created     string
		claimedRaw  sql.NullString
		lastError   sql.NullString
		finishedRaw sql.NullString
	)

	if err := scanner.Scan(
		&delivery.ID,
		&delivery.Ref,
		&delivery.SubscriptionRef,
		&delivery.Kind,
		&delivery.DedupeKey,
		&delivery.Payload,
		&delivery.Status,
		&delivery.Attempts,
		&available,
		&expires,
		&claimedRaw,
		&lastError,
		&created,
		&finishedRaw,
	); err != nil {
		return entity.NotificationDelivery{}, fmt.Errorf("scan notification delivery: %w", err)
	}

	var err error

	if delivery.AvailableAt, err = parseTimestamp("available_at", available); err != nil {
		return entity.NotificationDelivery{}, err
	}

	if delivery.ExpiresAt, err = parseTimestamp("expires_at", expires); err != nil {
		return entity.NotificationDelivery{}, err
	}

	if delivery.CreatedAt, err = parseTimestamp("created_at", created); err != nil {
		return entity.NotificationDelivery{}, err
	}

	if err := readTimestamp(claimedRaw, &delivery.ClaimedAt); err != nil {
		return entity.NotificationDelivery{}, err
	}

	if err := readTimestamp(finishedRaw, &delivery.FinishedAt); err != nil {
		return entity.NotificationDelivery{}, err
	}

	delivery.LastError = lastError.String

	return delivery, nil
}

func (s *Store) MarkNotificationSent(ctx context.Context, ref string, at time.Time) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MarkNotificationSent")
	defer endSpan()

	return s.updateNotification(ctx, `
		UPDATE notification_outbox
		SET status = ?, claimed_at = NULL, finished_at = ?, last_error = NULL
		WHERE ref = ? AND status = ?`,
		constant.NotificationStatusSent,
		at.UTC().Format(constant.TimestampLayout),
		ref,
		constant.NotificationStatusSending,
	)
}

func (s *Store) MarkNotificationRetry(
	ctx context.Context,
	ref string,
	next time.Time,
	message string,
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MarkNotificationRetry")
	defer endSpan()

	return s.updateNotification(ctx, `
		UPDATE notification_outbox
		SET status = ?, claimed_at = NULL, available_at = ?, last_error = ?
		WHERE ref = ? AND status = ?`,
		constant.NotificationStatusQueued,
		next.UTC().Format(constant.TimestampLayout),
		message,
		ref,
		constant.NotificationStatusSending,
	)
}

func (s *Store) MarkNotificationFailed(
	ctx context.Context,
	ref string,
	message string,
	at time.Time,
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MarkNotificationFailed")
	defer endSpan()

	return s.updateNotification(ctx, `
		UPDATE notification_outbox
		SET status = ?, claimed_at = NULL, finished_at = ?, last_error = ?
		WHERE ref = ? AND status = ?`,
		constant.NotificationStatusFailed,
		at.UTC().Format(constant.TimestampLayout),
		message,
		ref,
		constant.NotificationStatusSending,
	)
}

func (s *Store) MarkNotificationExpired(ctx context.Context, ref string, at time.Time) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MarkNotificationExpired")
	defer endSpan()

	return s.updateNotification(ctx, `
		UPDATE notification_outbox
		SET status = ?, claimed_at = NULL, finished_at = ?, last_error = 'expired'
		WHERE ref = ? AND status = ?`,
		constant.NotificationStatusExpired,
		at.UTC().Format(constant.TimestampLayout),
		ref,
		constant.NotificationStatusSending,
	)
}

func (s *Store) updateNotification(ctx context.Context, query string, args ...any) error {
	if _, err := s.db.ExecContext(ctx, query, args...); err != nil {
		return fmt.Errorf("update notification: %w", err)
	}

	return nil
}

func (s *Store) PruneNotifications(ctx context.Context, before time.Time) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.PruneNotifications")
	defer endSpan()

	res, err := s.db.ExecContext(ctx, `
		DELETE FROM notification_outbox
		WHERE status IN (?, ?, ?) AND finished_at IS NOT NULL AND finished_at < ?`,
		constant.NotificationStatusSent,
		constant.NotificationStatusFailed,
		constant.NotificationStatusExpired,
		before.UTC().Format(constant.TimestampLayout),
	)
	if err != nil {
		return 0, fmt.Errorf("prune notifications: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return 0, fmt.Errorf("prune notification rows: %w", err)
	}

	return int(affected), nil
}

func dueNotificationCandidates(
	ctx context.Context,
	tx *sql.Tx,
	nowRaw string,
	limit int,
) ([]entity.NotificationDelivery, error) {
	rows, err := tx.QueryContext(ctx, `
		SELECT `+notificationDeliveryColumns+`
		FROM notification_outbox
		WHERE status = ? AND available_at <= ? AND expires_at > ?
		ORDER BY id LIMIT ?`,
		constant.NotificationStatusQueued, nowRaw, nowRaw, clampLimit(limit))
	if err != nil {
		return nil, fmt.Errorf("select due notifications: %w", err)
	}

	defer func() { _ = rows.Close() }()

	candidates := make([]entity.NotificationDelivery, 0)

	for rows.Next() {
		delivery, scanErr := scanNotificationDelivery(rows)
		if scanErr != nil {
			return nil, scanErr
		}

		candidates = append(candidates, delivery)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate due notifications: %w", err)
	}

	return candidates, nil
}
