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

const budgetColumns = `b.id, b.ref, b.account_ref, a.name, a.kind,
	CASE WHEN a.archived_at IS NULL THEN 0 ELSE 1 END,
	b.amount_minor, b.currency, b.starts_on, b.archived_at, b.created_at`

const budgetFrom = `FROM budgets b JOIN accounts a ON a.ref = b.account_ref`

func (s *Store) CreateBudget(ctx context.Context, budget entity.Budget) (entity.Budget, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CreateBudget")
	defer endSpan()

	budget.Ref = uuid.New()
	budget.CreatedAt = time.Now().UTC()

	err := withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		res, execErr := tx.ExecContext(ctx, `
			INSERT INTO budgets
				(ref, account_ref, amount_minor, currency, starts_on, archived_at, created_at)
			VALUES (?, ?, ?, ?, ?, NULL, ?)`,
			budget.Ref,
			budget.AccountRef,
			budget.AmountMinor,
			budget.Currency,
			budget.StartsOn.Format(constant.DateLayout),
			budget.CreatedAt.Format(constant.TimestampLayout),
		)
		if execErr != nil {
			return auditRecord{}, fmt.Errorf("create budget: %w", uniqueViolation(execErr))
		}

		inserted, idErr := res.LastInsertId()
		if idErr != nil {
			return auditRecord{}, fmt.Errorf("budget id: %w", idErr)
		}

		budget.ID = inserted

		return auditRecord{
			Kind:   constant.AuditEntityBudget,
			ID:     budget.ID,
			Ref:    budget.Ref,
			Action: constant.AuditActionCreate,
			To:     budgetPayload(budget),
		}, nil
	})
	if err != nil {
		return entity.Budget{}, err
	}

	return budget, nil
}

func (s *Store) BudgetByRef(ctx context.Context, ref string) (entity.Budget, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.BudgetByRef")
	defer endSpan()

	return budgetByRefQuery(ctx, s.db, ref)
}

func (s *Store) ListBudgetVersions(ctx context.Context, accountRef string) ([]entity.Budget, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListBudgetVersions")
	defer endSpan()

	query := `SELECT ` + budgetColumns + ` ` + budgetFrom
	args := []any{}

	if accountRef != "" {
		query += ` WHERE b.account_ref = ?`

		args = append(args, accountRef)
	}

	query += ` ORDER BY b.account_ref, b.starts_on, b.id`

	return scanRows(ctx, s.db, "budget versions", query, args, scanBudgetRow)
}

func (s *Store) ReplaceBudget(
	ctx context.Context,
	current entity.Budget,
	next entity.Budget,
	at time.Time,
) (entity.Budget, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ReplaceBudget")
	defer endSpan()

	next.Ref = uuid.New()
	next.CreatedAt = time.Now().UTC()
	next.ArchivedAt = nil

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		if archiveErr := archiveBudgetForReplace(ctx, tx, current, at); archiveErr != nil {
			return archiveErr
		}

		return insertBudgetVersion(ctx, tx, &next)
	})
	if err != nil {
		return entity.Budget{}, err
	}

	return next, nil
}

func archiveBudgetForReplace(
	ctx context.Context,
	tx *sql.Tx,
	current entity.Budget,
	at time.Time,
) error {
	res, execErr := tx.ExecContext(ctx, `
		UPDATE budgets SET archived_at = ?
		WHERE ref = ? AND archived_at IS NULL`,
		at.UTC().Format(constant.TimestampLayout),
		current.Ref,
	)
	if execErr != nil {
		return fmt.Errorf("archive budget %q: %w", current.Ref, execErr)
	}

	affected, rowsErr := res.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("budget rows: %w", rowsErr)
	}

	if affected == 0 {
		return fmt.Errorf("%w: budget %s is not live", entity.ErrInvalidState, current.Ref)
	}

	archived := current
	archived.ArchivedAt = &at

	return appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityBudget,
		ID:     archived.ID,
		Ref:    archived.Ref,
		Action: constant.AuditActionUpdate,
		From:   budgetPayload(current),
		To:     budgetPayload(archived),
	})
}

func insertBudgetVersion(ctx context.Context, tx *sql.Tx, next *entity.Budget) error {
	res, execErr := tx.ExecContext(ctx, `
		INSERT INTO budgets
			(ref, account_ref, amount_minor, currency, starts_on, archived_at, created_at)
		VALUES (?, ?, ?, ?, ?, NULL, ?)`,
		next.Ref,
		next.AccountRef,
		next.AmountMinor,
		next.Currency,
		next.StartsOn.Format(constant.DateLayout),
		next.CreatedAt.Format(constant.TimestampLayout),
	)
	if execErr != nil {
		return fmt.Errorf("replace budget: %w", uniqueViolation(execErr))
	}

	inserted, idErr := res.LastInsertId()
	if idErr != nil {
		return fmt.Errorf("budget id: %w", idErr)
	}

	next.ID = inserted

	return appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityBudget,
		ID:     next.ID,
		Ref:    next.Ref,
		Action: constant.AuditActionCreate,
		To:     budgetPayload(*next),
	})
}

func (s *Store) ArchiveBudget(
	ctx context.Context,
	ref string,
	at time.Time,
) (entity.Budget, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ArchiveBudget")
	defer endSpan()

	var (
		saved entity.Budget
		found bool
	)

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		current, exists, findErr := budgetByRefQuery(ctx, tx, ref)
		if findErr != nil {
			return findErr
		}

		if !exists {
			return nil
		}

		found = true
		saved = current

		if current.ArchivedAt != nil {
			return nil
		}

		if _, execErr := tx.ExecContext(ctx, `
			UPDATE budgets SET archived_at = ? WHERE ref = ?`,
			at.UTC().Format(constant.TimestampLayout),
			ref,
		); execErr != nil {
			return fmt.Errorf("archive budget %q: %w", ref, execErr)
		}

		archived := current
		archived.ArchivedAt = &at
		saved = archived

		return appendAudit(ctx, tx, auditRecord{
			Kind:   constant.AuditEntityBudget,
			ID:     archived.ID,
			Ref:    archived.Ref,
			Action: constant.AuditActionUpdate,
			From:   budgetPayload(current),
			To:     budgetPayload(archived),
		})
	})
	if err != nil {
		return entity.Budget{}, false, err
	}

	return saved, found, nil
}

type budgetRowQuerier interface {
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
}

func budgetByRefQuery(
	ctx context.Context,
	query budgetRowQuerier,
	ref string,
) (entity.Budget, bool, error) {
	row := query.QueryRowContext(ctx, `SELECT `+budgetColumns+` `+budgetFrom+` WHERE b.ref = ?`, ref)

	budget, err := scanBudgetRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Budget{}, false, nil
	}

	if err != nil {
		return entity.Budget{}, false, fmt.Errorf("budget %q: %w", ref, err)
	}

	return budget, true, nil
}

func scanBudgetRow(scanner rowScanner) (entity.Budget, error) {
	var (
		budget      entity.Budget
		archivedRaw sql.NullString
		startsRaw   string
		createdRaw  string
	)

	if err := scanner.Scan(
		&budget.ID,
		&budget.Ref,
		&budget.AccountRef,
		&budget.AccountName,
		&budget.AccountKind,
		&budget.AccountArchived,
		&budget.AmountMinor,
		&budget.Currency,
		&startsRaw,
		&archivedRaw,
		&createdRaw,
	); err != nil {
		return entity.Budget{}, err
	}

	startsOn, parseErr := time.Parse(constant.DateLayout, startsRaw)
	if parseErr != nil {
		return entity.Budget{}, fmt.Errorf("starts_on %q: %w", startsRaw, parseErr)
	}

	budget.StartsOn = startsOn

	if archivedRaw.Valid {
		at, timeErr := time.Parse(constant.TimestampLayout, archivedRaw.String)
		if timeErr != nil {
			return entity.Budget{}, fmt.Errorf("archived_at %q: %w", archivedRaw.String, timeErr)
		}

		budget.ArchivedAt = &at
	}

	createdAt, createdErr := time.Parse(constant.TimestampLayout, createdRaw)
	if createdErr != nil {
		return entity.Budget{}, fmt.Errorf("created_at %q: %w", createdRaw, createdErr)
	}

	budget.CreatedAt = createdAt

	return budget, nil
}

func budgetPayload(budget entity.Budget) entity.BudgetChanged {
	return entity.BudgetChanged{
		AccountRef:  budget.AccountRef,
		AmountMinor: budget.AmountMinor,
		Currency:    budget.Currency,
		StartsOn:    budget.StartsOn.Format(constant.DateLayout),
		ArchivedAt:  auditTime(budget.ArchivedAt),
	}
}
