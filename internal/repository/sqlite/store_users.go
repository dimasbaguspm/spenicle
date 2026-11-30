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

const userColumns = `id, ref, name, password_hash, password_changed_at, created_at`

func (s *Store) User(ctx context.Context) (entity.User, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.User")
	defer endSpan()

	user, err := scanUserRow(s.db.QueryRowContext(ctx,
		`SELECT `+userColumns+` FROM users ORDER BY id LIMIT 1`))
	if errors.Is(err, sql.ErrNoRows) {
		return entity.User{}, false, nil
	}

	if err != nil {
		return entity.User{}, false, fmt.Errorf("user: %w", err)
	}

	return user, true, nil
}

func (s *Store) CreateUser(ctx context.Context, user entity.User) (entity.User, error) {
	if user.Ref == "" {
		user.Ref = uuid.New()
	}

	now := time.Now().UTC()
	if user.CreatedAt.IsZero() {
		user.CreatedAt = now
	}

	if user.PasswordChangedAt.IsZero() {
		user.PasswordChangedAt = now
	}

	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CreateUser")
	defer endSpan()

	err := withAudit(ctx, s,
		func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
			res, execErr := tx.ExecContext(ctx, `
			INSERT INTO users (ref, name, password_hash, password_changed_at, created_at)
			VALUES (?, ?, ?, ?, ?)`,
				user.Ref,
				user.Name,
				string(user.PasswordHash),
				user.PasswordChangedAt.Format(constant.TimestampLayout),
				user.CreatedAt.Format(constant.TimestampLayout),
			)
			if execErr != nil {
				return auditRecord{}, fmt.Errorf("insert user: %w", uniqueViolation(execErr))
			}

			id, idErr := res.LastInsertId()
			if idErr != nil {
				return auditRecord{}, fmt.Errorf("user id: %w", idErr)
			}

			user.ID = id

			return auditRecord{
				Kind:   constant.AuditEntityUser,
				ID:     user.ID,
				Ref:    user.Ref,
				Action: constant.AuditActionCreate,
				To: entity.UserChanged{
					PasswordChangedAt: user.PasswordChangedAt.Format(constant.TimestampLayout),
				},
			}, nil
		})
	if err != nil {
		return entity.User{}, err
	}

	return user, nil
}

func (s *Store) SetUserPassword(
	ctx context.Context,
	hash entity.PasswordHash,
	at time.Time,
) (entity.User, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SetUserPassword")
	defer endSpan()

	user, found, err := s.User(ctx)
	if err != nil {
		return entity.User{}, err
	}

	if !found {
		return entity.User{}, fmt.Errorf("%w: no user to set a password on", entity.ErrNotFound)
	}

	user.PasswordHash = hash
	user.PasswordChangedAt = at

	err = withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		if _, execErr := tx.ExecContext(ctx,
			`UPDATE users SET password_hash = ?, password_changed_at = ? WHERE ref = ?`,
			string(hash), at.Format(constant.TimestampLayout), user.Ref,
		); execErr != nil {
			return auditRecord{}, fmt.Errorf("set user password: %w", execErr)
		}

		return auditRecord{
			Kind:   constant.AuditEntityUser,
			ID:     user.ID,
			Ref:    user.Ref,
			Action: constant.AuditActionPassword,
			To:     entity.UserChanged{PasswordChangedAt: at.Format(constant.TimestampLayout)},
		}, nil
	})
	if err != nil {
		return entity.User{}, err
	}

	return user, nil
}

func (s *Store) SetUserName(ctx context.Context, name, _ string) (entity.User, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SetUserName")
	defer endSpan()

	user, found, err := s.User(ctx)
	if err != nil {
		return entity.User{}, err
	}

	if !found {
		return entity.User{}, fmt.Errorf("%w: no user to name", entity.ErrNotFound)
	}

	err = withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		if _, execErr := tx.ExecContext(ctx,
			`UPDATE users SET name = ? WHERE ref = ?`, name, user.Ref,
		); execErr != nil {
			return auditRecord{}, fmt.Errorf("set user name: %w", execErr)
		}

		return auditRecord{
			Kind:   constant.AuditEntityUser,
			ID:     user.ID,
			Ref:    user.Ref,
			Action: constant.AuditActionUpdate,
			From:   entity.UserNamed{Name: user.Name},
			To:     entity.UserNamed{Name: name},
		}, nil
	})
	if err != nil {
		return entity.User{}, err
	}

	user.Name = name

	return user, nil
}

func scanUserRow(scanner interface{ Scan(dest ...any) error }) (entity.User, error) {
	var (
		user       entity.User
		hash       string
		changedRaw string
		createdRaw string
	)

	if err := scanner.Scan(&user.ID, &user.Ref, &user.Name, &hash, &changedRaw,
		&createdRaw); err != nil {
		return entity.User{}, err
	}

	user.PasswordHash = entity.PasswordHash(hash)

	var err error

	if user.PasswordChangedAt, err = time.Parse(constant.TimestampLayout, changedRaw); err != nil {
		return entity.User{}, fmt.Errorf("user password_changed_at %q: %w", changedRaw, err)
	}

	if user.CreatedAt, err = time.Parse(constant.TimestampLayout, createdRaw); err != nil {
		return entity.User{}, fmt.Errorf("user created_at %q: %w", createdRaw, err)
	}

	return user, nil
}
