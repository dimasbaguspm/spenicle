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

const payeeColumns = `p.id, p.ref, p.name,
	COALESCE(p.default_account_ref, ''), COALESCE(p.default_category_ref, ''),
	p.archived_at, p.created_at, p.lat_e6, p.lng_e6, COALESCE(p.metadata, '')`

const payeeFrom = `FROM payees p`

func (s *Store) CreatePayee(ctx context.Context, payee entity.Payee) (entity.Payee, error) {
	payee.Name = strings.TrimSpace(payee.Name)

	if err := requireAccounts(ctx, s.db, payee.DefaultAccountRef, payee.DefaultCategoryRef); err != nil {
		return entity.Payee{}, err
	}

	payee.Ref = uuid.New()
	payee.CreatedAt = time.Now().UTC()

	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CreatePayee")
	defer endSpan()

	err := withAudit(ctx, s,
		func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
			res, execErr := tx.ExecContext(ctx, `
			INSERT INTO payees
				(ref, name, default_account_ref, default_category_ref, archived_at, created_at,
				 lat_e6, lng_e6, metadata)
			VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
				payee.Ref,
				payee.Name,
				nullString(payee.DefaultAccountRef),
				nullString(payee.DefaultCategoryRef),
				payee.CreatedAt.Format(constant.TimestampLayout),
				nullInt(payee.LatE6),
				nullInt(payee.LngE6),
				payee.Metadata,
			)
			if execErr != nil {
				return auditRecord{},
					fmt.Errorf("create payee %q: %w", payee.Name, uniqueViolation(execErr))
			}

			id, idErr := res.LastInsertId()
			if idErr != nil {
				return auditRecord{}, fmt.Errorf("payee id: %w", idErr)
			}

			payee.ID = id

			return auditRecord{
				Kind:   constant.AuditEntityPayee,
				ID:     payee.ID,
				Ref:    payee.Ref,
				Action: constant.AuditActionCreate,
				To:     entity.PayeeChanged{Name: payee.Name, Metadata: metadataAudit(payee.Metadata)},
			}, nil
		})
	if err != nil {
		return entity.Payee{}, err
	}

	return payee, nil
}

func (s *Store) PayeeByRef(ctx context.Context, ref string) (entity.Payee, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.PayeeByRef")
	defer endSpan()

	row := s.db.QueryRowContext(ctx,
		`SELECT `+payeeColumns+` `+payeeFrom+` WHERE p.ref = ?`, ref)

	payee, err := scanPayeeRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Payee{}, false, nil
	}

	if err != nil {
		return entity.Payee{}, false, fmt.Errorf("payee %q: %w", ref, err)
	}

	return payee, true, nil
}

func (s *Store) ListPayees(ctx context.Context, filter entity.PayeeFilter) ([]entity.Payee, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListPayees")
	defer endSpan()

	limit := clampLimit(filter.Limit)

	builder := newList("payees p", payeeColumns)
	builder.prefix("p.name", filter.Query)
	builder.inList("p.ref", filter.Refs)
	builder.nullFlag("p.archived_at", filter.Archived)
	builder.after("p.name, p.id", "name, id", "payees", filter.Cursor)
	builder.orderBy("p.name, p.id")

	query, args := builder.page(limit)

	return scanRows(ctx, s.db, "payees", query, args, scanPayeeRow)
}

func (s *Store) UpdatePayee(ctx context.Context, payee entity.Payee) (entity.Payee, error) {
	payee.Name = strings.TrimSpace(payee.Name)

	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.UpdatePayee")
	defer endSpan()

	if err := requireAccounts(ctx, s.db, payee.DefaultAccountRef, payee.DefaultCategoryRef); err != nil {
		return entity.Payee{}, err
	}

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		var currentArchived sql.NullString
		if readErr := tx.QueryRowContext(ctx,
			`SELECT archived_at FROM payees WHERE ref = ?`, payee.Ref,
		).Scan(&currentArchived); readErr != nil {
			if errors.Is(readErr, sql.ErrNoRows) {
				return fmt.Errorf("%w: payee %s", entity.ErrNotFound, payee.Ref)
			}

			return fmt.Errorf("load payee %q: %w", payee.Ref, readErr)
		}

		if payee.ArchivedAt != nil && !currentArchived.Valid {
			rules, rulesErr := recurringRulesUsingPayee(ctx, tx, payee.Ref)
			if rulesErr != nil {
				return rulesErr
			}

			if len(rules) > 0 {
				return fmt.Errorf("%w: payee is used by %d recurring rule(s)",
					entity.ErrInUse, len(rules))
			}
		}

		if _, execErr := tx.ExecContext(ctx, `
			UPDATE payees SET name = ?, default_account_ref = ?, default_category_ref = ?,
				archived_at = ?, lat_e6 = ?, lng_e6 = ?, metadata = ?
			WHERE ref = ?`,
			payee.Name,
			nullString(payee.DefaultAccountRef),
			nullString(payee.DefaultCategoryRef),
			nullTime(payee.ArchivedAt),
			nullInt(payee.LatE6),
			nullInt(payee.LngE6),
			payee.Metadata,
			payee.Ref,
		); execErr != nil {
			return fmt.Errorf("update payee %q: %w", payee.Ref, uniqueViolation(execErr))
		}

		return appendAudit(ctx, tx, auditRecord{
			Kind:   constant.AuditEntityPayee,
			ID:     payee.ID,
			Ref:    payee.Ref,
			Action: constant.AuditActionUpdate,
			To: entity.PayeeChanged{
				Name: payee.Name, Metadata: metadataAudit(payee.Metadata),
				ArchivedAt: auditTime(payee.ArchivedAt),
			},
		})
	})
	if err != nil {
		return entity.Payee{}, err
	}

	return payee, nil
}

func scanPayeeRow(scanner rowScanner) (entity.Payee, error) {
	var (
		payee      entity.Payee
		archivedAt sql.NullString
		createdRaw string
		latE6      sql.NullInt64
		lngE6      sql.NullInt64
	)

	if err := scanner.Scan(&payee.ID, &payee.Ref, &payee.Name,
		&payee.DefaultAccountRef, &payee.DefaultCategoryRef, &archivedAt, &createdRaw,
		&latE6, &lngE6, &payee.Metadata); err != nil {
		return entity.Payee{}, err
	}

	if latE6.Valid && lngE6.Valid {
		payee.LatE6 = &latE6.Int64
		payee.LngE6 = &lngE6.Int64
	}

	if archivedAt.Valid {
		at, err := time.Parse(constant.TimestampLayout, archivedAt.String)
		if err != nil {
			return entity.Payee{}, fmt.Errorf("archived_at %q: %w", archivedAt.String, err)
		}

		payee.ArchivedAt = &at
	}

	createdAt, err := time.Parse(constant.TimestampLayout, createdRaw)
	if err != nil {
		return entity.Payee{}, fmt.Errorf("created_at %q: %w", createdRaw, err)
	}

	payee.CreatedAt = createdAt

	return payee, nil
}
