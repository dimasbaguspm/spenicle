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

const accountColumns = `id, ref, name, kind, COALESCE(parent_ref, ''), currency, icon,
	COALESCE(metadata, ''), archived_at, created_at`

func (s *Store) CountAccounts(ctx context.Context) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CountAccounts")
	defer endSpan()

	var n int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM accounts`).Scan(&n); err != nil {
		return 0, fmt.Errorf("count accounts: %w", err)
	}

	return n, nil
}

func (s *Store) CreateAccountWithParent(
	ctx context.Context,
	name, kind, currency, parentRef, metadata string,
) (entity.Account, error) {
	name = strings.TrimSpace(name)

	account := entity.Account{
		Ref:       uuid.New(),
		Name:      name,
		Kind:      kind,
		Currency:  currency,
		Metadata:  metadata,
		CreatedAt: time.Now().UTC(),
	}

	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CreateAccountWithParent")
	defer endSpan()

	err := withAudit(ctx, s,
		func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
			parent, resolveErr := s.resolveParent(ctx, tx, entity.Account{Kind: kind}, parentRef)
			if resolveErr != nil {
				return auditRecord{}, resolveErr
			}

			account.ParentRef = parent

			res, execErr := tx.ExecContext(
				ctx,
				`INSERT INTO accounts
				 (ref, name, kind, parent_ref, currency, icon, metadata, archived_at, created_at)
				 VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, ?)`,
				account.Ref,
				name,
				kind,
				nullString(parent),
				currency,
				account.Metadata,
				account.CreatedAt.Format(constant.TimestampLayout),
			)
			if execErr != nil {
				return auditRecord{},
					fmt.Errorf("create account %q: %w", name, uniqueViolation(execErr))
			}

			id, idErr := res.LastInsertId()
			if idErr != nil {
				return auditRecord{}, fmt.Errorf("account id: %w", idErr)
			}

			account.ID = id

			return auditRecord{
				Kind:   constant.AuditEntityAccount,
				ID:     id,
				Ref:    account.Ref,
				Action: constant.AuditActionCreate,
				To: entity.AccountChanged{
					Name: name, Kind: kind, Currency: currency, Metadata: metadataAudit(account.Metadata),
					ParentRef: parentRef,
				},
			}, nil
		})
	if err != nil {
		return entity.Account{}, err
	}

	return account, nil
}

func (s *Store) FindAccount(ctx context.Context, name, kind string) (entity.Account, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.FindAccount")
	defer endSpan()

	row := s.db.QueryRowContext(ctx,
		`SELECT `+accountColumns+` FROM accounts WHERE name = ? AND kind = ?`, name, kind)

	account, err := scanAccountRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Account{}, false, nil
	}

	if err != nil {
		return entity.Account{}, false, fmt.Errorf("find account %q: %w", name, err)
	}

	return account, true, nil
}

func (s *Store) UpdateAccount(ctx context.Context, account entity.Account) (entity.Account, error) {
	account.Name = strings.TrimSpace(account.Name)

	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.UpdateAccount")
	defer endSpan()

	err := withAudit(ctx, s,
		func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
			if guardErr := guardAccountUpdate(ctx, tx, account); guardErr != nil {
				return auditRecord{}, guardErr
			}

			parent, resolveErr := s.resolveParent(ctx, tx, account, account.ParentRef)
			if resolveErr != nil {
				return auditRecord{}, resolveErr
			}

			account.ParentRef = parent

			res, execErr := tx.ExecContext(ctx, `
			UPDATE accounts SET name = ?, icon = ?, metadata = ?, archived_at = ?, parent_ref = ?
			WHERE ref = ?`,
				account.Name,
				nullString(account.Icon),
				account.Metadata,
				nullTime(account.ArchivedAt),
				nullString(parent),
				account.Ref,
			)
			if execErr != nil {
				return auditRecord{},
					fmt.Errorf("update account %q: %w", account.Ref, uniqueViolation(execErr))
			}

			affected, rowsErr := res.RowsAffected()
			if rowsErr != nil {
				return auditRecord{}, fmt.Errorf("account rows: %w", rowsErr)
			}

			if affected == 0 {
				return auditRecord{},
					fmt.Errorf("%w: account %s", entity.ErrNotFound, account.Ref)
			}

			return auditRecord{
				Kind:   constant.AuditEntityAccount,
				ID:     account.ID,
				Ref:    account.Ref,
				Action: constant.AuditActionUpdate,
				To: entity.AccountChanged{
					Name:       account.Name,
					Icon:       account.Icon,
					Metadata:   metadataAudit(account.Metadata),
					ParentRef:  parent,
					ArchivedAt: auditTime(account.ArchivedAt),
				},
			}, nil
		})
	if err != nil {
		return entity.Account{}, err
	}

	return account, nil
}

func guardAccountUpdate(ctx context.Context, tx *sql.Tx, account entity.Account) error {
	var (
		currentName     string
		currentKind     string
		currentArchived sql.NullString
	)

	if readErr := tx.QueryRowContext(ctx,
		`SELECT name, kind, archived_at FROM accounts WHERE ref = ?`, account.Ref,
	).Scan(&currentName, &currentKind, &currentArchived); readErr != nil {
		if errors.Is(readErr, sql.ErrNoRows) {
			return fmt.Errorf("%w: account %s", entity.ErrNotFound, account.Ref)
		}

		return fmt.Errorf("load account %q: %w", account.Ref, readErr)
	}

	if currentName == constant.SeedExpenseAccount && currentKind == constant.AccountKindExpense {
		if err := guardUnsortedUpdate(ctx, tx, account, currentName, currentArchived); err != nil {
			return err
		}
	}

	if account.ArchivedAt == nil || currentArchived.Valid {
		return nil
	}

	rules, err := recurringRulesUsingAccount(ctx, tx, account.Ref)
	if err != nil {
		return err
	}

	if len(rules) > 0 {
		return fmt.Errorf("%w: account is used by %d recurring rule(s)", entity.ErrInUse, len(rules))
	}

	return nil
}

func guardUnsortedUpdate(
	ctx context.Context,
	tx *sql.Tx,
	account entity.Account,
	currentName string,
	currentArchived sql.NullString,
) error {
	if account.Name != currentName {
		return fmt.Errorf("%w: %s cannot be renamed", entity.ErrInUse, constant.SeedExpenseAccount)
	}

	if account.ArchivedAt == nil || currentArchived.Valid {
		return nil
	}

	var balance int64
	if readErr := tx.QueryRowContext(ctx,
		`SELECT COALESCE(SUM(base_amount_minor), 0) FROM postings WHERE account_ref = ?`,
		account.Ref,
	).Scan(&balance); readErr != nil {
		return fmt.Errorf("load %s balance: %w", constant.SeedExpenseAccount, readErr)
	}

	if balance != 0 {
		return fmt.Errorf("%w: %s can only be archived while its balance is zero",
			entity.ErrInUse, constant.SeedExpenseAccount)
	}

	return nil
}

func (s *Store) resolveParent(
	ctx context.Context,
	tx *sql.Tx,
	child entity.Account,
	parentRef string,
) (string, error) {
	if parentRef == "" {
		return "", nil
	}

	chain, err := s.parentChain(ctx, tx, parentRef)
	if err != nil {
		return "", err
	}

	descendants := 0

	if child.Ref != "" {
		height, heightErr := s.subtreeHeight(ctx, tx, child.Ref)
		if heightErr != nil {
			return "", heightErr
		}

		descendants = height
	}

	if err := entity.CheckParent(entity.AccountParent{
		ChildRef:    child.Ref,
		ChildKind:   child.Kind,
		Ancestors:   chain,
		Descendants: descendants,
	}); err != nil {
		return "", err
	}

	return parentRef, nil
}

func (s *Store) parentChain(ctx context.Context, tx *sql.Tx, ref string) ([]entity.Account, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ParentChain")
	defer endSpan()

	out, err := scanRows(ctx, tx, "parent chain", `
		WITH RECURSIVE chain(ref, kind, parent_ref, depth) AS (
			SELECT ref, kind, parent_ref, 1 FROM accounts WHERE ref = ?
			UNION ALL
			SELECT a.ref, a.kind, a.parent_ref, chain.depth + 1
			FROM accounts a JOIN chain ON a.ref = chain.parent_ref
		)
		SELECT ref, kind FROM chain ORDER BY depth`, []any{ref},
		func(scanner rowScanner) (entity.Account, error) {
			var account entity.Account

			err := scanner.Scan(&account.Ref, &account.Kind)

			return account, err
		})
	if err != nil {
		return nil, fmt.Errorf("parent chain %q: %w", ref, err)
	}

	if len(out) == 0 {
		return nil, fmt.Errorf("%w: account %s", entity.ErrNotFound, ref)
	}

	return out, nil
}

func (s *Store) subtreeHeight(ctx context.Context, tx *sql.Tx, ref string) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SubtreeHeight")
	defer endSpan()

	var height int

	if err := tx.QueryRowContext(ctx, `
		WITH RECURSIVE down(ref, depth) AS (
			SELECT ref, 0 FROM accounts WHERE ref = ?
			UNION ALL
			SELECT a.ref, down.depth + 1 FROM accounts a JOIN down ON a.parent_ref = down.ref
		)
		SELECT COALESCE(MAX(depth), 0) FROM down`, ref).Scan(&height); err != nil {
		return 0, fmt.Errorf("measure subtree %s: %w", ref, err)
	}

	return height, nil
}

func (s *Store) AccountByRef(
	ctx context.Context,
	ref string,
) (entity.Account, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AccountByRef")
	defer endSpan()

	row := s.db.QueryRowContext(ctx, `SELECT `+accountColumns+` FROM accounts WHERE ref = ?`, ref)

	account, err := scanAccountRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Account{}, false, nil
	}

	if err != nil {
		return entity.Account{}, false, fmt.Errorf("account %q: %w", ref, err)
	}

	return account, true, nil
}

func (s *Store) ListAccounts(ctx context.Context, filter entity.AccountFilter) ([]entity.Account, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListAccounts")
	defer endSpan()

	limit := clampLimit(filter.Limit)

	builder := newList("accounts", accountColumns)
	builder.eq("kind", filter.Kind)
	builder.eq("currency", filter.Currency)
	builder.prefix("name", filter.Query)
	builder.parentRef("parent_ref", filter.ParentRef)
	builder.inList("ref", filter.Refs)
	builder.nullFlag("archived_at", filter.Archived)
	builder.after("accounts.kind, accounts.name, accounts.id", "kind, name, id", "accounts", filter.Cursor)
	builder.orderBy("kind, name, id")

	query, args := builder.page(limit)

	return scanRows(ctx, s.db, "accounts", query, args, scanAccountRow)
}

// ReconciledByAccount is the part of each balance whose entries carry a tick: what a statement has
// already accounted for. It is derived on every read, because a tick must never need a cache rebuild.
func (s *Store) ReconciledByAccount(ctx context.Context, on time.Time) (map[string]int64, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ReconciledByAccount")
	defer endSpan()

	out := make(map[string]int64)

	err := scanEach(ctx, s.db, "reconciled balances", `
		SELECT p.account_ref, SUM(p.base_amount_minor)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		WHERE e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
		  AND e.reconciled_at IS NOT NULL
		  AND e.occurred_on <= ?
		GROUP BY p.account_ref`, []any{on.Format(constant.DateLayout)}, func(row rowScanner) error {
		var (
			ref     string
			balance int64
		)

		if scanErr := row.Scan(&ref, &balance); scanErr != nil {
			return fmt.Errorf("scan reconciled balance: %w", scanErr)
		}

		out[ref] = balance

		return nil
	})
	if err != nil {
		return nil, err
	}

	return out, nil
}

func (s *Store) BalancesByAccount(ctx context.Context, on time.Time) (map[string]int64, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.BalancesByAccount")
	defer endSpan()

	balances := map[string]int64{}

	err := scanEach(ctx, s.db, "balances", `
		SELECT a.ref, COALESCE(SUM(CASE WHEN e.occurred_on <= ? THEN p.base_amount_minor ELSE 0 END), 0)
		FROM accounts a
		LEFT JOIN postings p ON p.account_ref = a.ref
		LEFT JOIN entries e ON e.ref = p.entry_ref
		GROUP BY a.ref`, []any{on.Format(constant.DateLayout)}, func(row rowScanner) error {
		var (
			accountRef string
			total      int64
		)

		if scanErr := row.Scan(&accountRef, &total); scanErr != nil {
			return fmt.Errorf("scan balance: %w", scanErr)
		}

		balances[accountRef] = total

		return nil
	})
	if err != nil {
		return nil, err
	}

	return balances, nil
}

func scanAccountRow(scanner rowScanner) (entity.Account, error) {
	var (
		account     entity.Account
		icon        sql.NullString
		archivedRaw sql.NullString
		createdRaw  string
	)

	if err := scanner.Scan(
		&account.ID,
		&account.Ref,
		&account.Name,
		&account.Kind,
		&account.ParentRef,
		&account.Currency,
		&icon,
		&account.Metadata,
		&archivedRaw,
		&createdRaw,
	); err != nil {
		return entity.Account{}, err
	}

	account.Icon = icon.String

	if archivedRaw.Valid {
		at, err := time.Parse(constant.TimestampLayout, archivedRaw.String)
		if err != nil {
			return entity.Account{}, fmt.Errorf("archived_at %q: %w", archivedRaw.String, err)
		}

		account.ArchivedAt = &at
	}

	createdAt, err := time.Parse(constant.TimestampLayout, createdRaw)
	if err != nil {
		return entity.Account{}, fmt.Errorf("created_at %q: %w", createdRaw, err)
	}

	account.CreatedAt = createdAt

	return account, nil
}
