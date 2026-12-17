package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

func (s *Store) IntegrityCheck(ctx context.Context) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.IntegrityCheck")
	defer endSpan()

	if err := s.quickCheck(ctx); err != nil {
		return err
	}

	if err := s.foreignKeyCheck(ctx); err != nil {
		return err
	}

	var (
		ref     string
		posting int
		native  int64
		base    int64
	)

	err := s.db.QueryRowContext(ctx, `
		SELECT e.ref, COUNT(p.id), COALESCE(SUM(p.amount_minor), 0),
		       COALESCE(SUM(p.base_amount_minor), 0)
		FROM entries e
		LEFT JOIN postings p ON p.entry_ref = e.ref
		GROUP BY e.ref
		HAVING COUNT(p.id) < 2
		    OR COALESCE(SUM(p.amount_minor), 0) <> 0
		    OR COALESCE(SUM(p.base_amount_minor), 0) <> 0
		LIMIT 1`).Scan(&ref, &posting, &native, &base)
	if err == nil {
		return fmt.Errorf("unbalanced entry %s: postings=%d native=%d base=%d",
			ref, posting, native, base)
	}

	if !errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("check balanced entries: %w", err)
	}

	var (
		accountRef string
		stored     int64
		posted     int64
	)

	err = s.db.QueryRowContext(ctx, `
		SELECT a.ref, a.balance_minor, COALESCE(SUM(p.base_amount_minor), 0)
		FROM accounts a
		LEFT JOIN postings p ON p.account_ref = a.ref
		WHERE a.balance_dirty = 0
		GROUP BY a.ref
		HAVING a.balance_minor <> COALESCE(SUM(p.base_amount_minor), 0)
		LIMIT 1`).Scan(&accountRef, &stored, &posted)
	if err == nil {
		return fmt.Errorf("stale account balance %s: stored=%d postings=%d",
			accountRef, stored, posted)
	}

	if !errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("check account balances: %w", err)
	}

	return nil
}

func (s *Store) quickCheck(ctx context.Context) error {
	rows, err := s.db.QueryContext(ctx, `PRAGMA quick_check`)
	if err != nil {
		return fmt.Errorf("sqlite quick_check: %w", err)
	}

	defer func() { _ = rows.Close() }()

	var result string
	if rows.Next() {
		if scanErr := rows.Scan(&result); scanErr != nil {
			return fmt.Errorf("scan quick_check: %w", scanErr)
		}

		if result != "ok" {
			return fmt.Errorf("sqlite quick_check: %s", result)
		}
	}

	if err := rows.Err(); err != nil {
		return fmt.Errorf("iterate quick_check: %w", err)
	}

	return nil
}

func (s *Store) foreignKeyCheck(ctx context.Context) error {
	rows, err := s.db.QueryContext(ctx, `PRAGMA foreign_key_check`)
	if err != nil {
		return fmt.Errorf("check foreign keys: %w", err)
	}

	defer func() { _ = rows.Close() }()

	if rows.Next() {
		var table, parent string

		var rowID, constraintID sql.NullInt64
		if scanErr := rows.Scan(&table, &rowID, &parent, &constraintID); scanErr != nil {
			return fmt.Errorf("scan foreign key violation: %w", scanErr)
		}

		return fmt.Errorf("foreign key violation: table %q row %d references %q",
			table, rowID.Int64, parent)
	}

	if err := rows.Err(); err != nil {
		return fmt.Errorf("iterate foreign key check: %w", err)
	}

	return nil
}
