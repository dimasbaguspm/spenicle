package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func updateBalances(
	ctx context.Context,
	tx *sql.Tx,
	entryRef string,
	occurredOn string,
	postings []entity.Posting,
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.updateBalances")
	defer endSpan()

	deltas := make(map[string]int64, len(postings))
	accounts := make([]string, 0, len(postings))

	for _, posting := range postings {
		if _, seen := deltas[posting.AccountRef]; !seen {
			accounts = append(accounts, posting.AccountRef)
		}

		deltas[posting.AccountRef] += posting.BaseAmountMinor
	}

	for _, accountRef := range accounts {
		if err := applyAccountBalance(
			ctx, tx, accountRef, entryRef, occurredOn, deltas[accountRef],
		); err != nil {
			return err
		}
	}

	return nil
}

func applyAccountBalance(
	ctx context.Context,
	tx *sql.Tx,
	accountRef, entryRef, occurredOn string,
	delta int64,
) error {
	var (
		dirty   bool
		through sql.NullString
	)

	if err := tx.QueryRowContext(ctx,
		`SELECT balance_dirty, balance_through_on FROM accounts WHERE ref = ?`,
		accountRef).Scan(&dirty, &through); err != nil {
		return fmt.Errorf("select account balance: %w", err)
	}

	if dirty {
		return rebuildRunningBalancesInTx(ctx, tx, accountRef)
	}

	if _, err := tx.ExecContext(ctx, `
		UPDATE accounts SET
			balance_minor = balance_minor + ?,
			balance_through_on = CASE
				WHEN balance_through_on IS NULL OR balance_through_on < ? THEN ?
				ELSE balance_through_on
			END
		WHERE ref = ?`, delta, occurredOn, occurredOn, accountRef); err != nil {
		return fmt.Errorf("apply account balance: %w", err)
	}

	return shiftRunningBalances(ctx, tx, accountRef, entryRef, occurredOn, delta)
}

func shiftRunningBalances(
	ctx context.Context,
	tx *sql.Tx,
	accountRef, entryRef string,
	occurredOn string,
	delta int64,
) error {
	var entryID int64

	if err := tx.QueryRowContext(ctx,
		`SELECT id FROM entries WHERE ref = ?`, entryRef).Scan(&entryID); err != nil {
		return fmt.Errorf("entry id: %w", err)
	}

	var prior int64

	err := tx.QueryRowContext(ctx, `
		SELECT COALESCE((
			SELECT rb.balance_minor FROM entry_balances rb
			JOIN entries e ON e.ref = rb.entry_ref
			WHERE rb.account_ref = ? AND
			      (e.occurred_on < ? OR (e.occurred_on = ? AND e.id < ?))
			ORDER BY e.occurred_on DESC, e.id DESC LIMIT 1
		), 0)`, accountRef, occurredOn, occurredOn, entryID).Scan(&prior)
	if err != nil {
		return fmt.Errorf("prior running balance: %w", err)
	}

	_, err = tx.ExecContext(ctx, `
		UPDATE entry_balances SET balance_minor = balance_minor + ?
		WHERE account_ref = ? AND ref IN (
			SELECT rb.ref FROM entry_balances rb
			JOIN entries e ON e.ref = rb.entry_ref
			WHERE rb.account_ref = ? AND
			      (e.occurred_on > ? OR (e.occurred_on = ? AND e.id > ?))
		)
	`, delta, accountRef, accountRef, occurredOn, occurredOn, entryID)
	if err != nil {
		return fmt.Errorf("shift running balances: %w", err)
	}

	_, err = tx.ExecContext(ctx, `
		INSERT INTO entry_balances
			(ref, account_ref, entry_ref, occurred_on, balance_minor)
		VALUES (?, ?, ?, ?, ?)`,
		uuid.New(), accountRef, entryRef, occurredOn, prior+delta)
	if err != nil {
		return fmt.Errorf("insert running balance: %w", err)
	}

	return nil
}

func (s *Store) attachBalances(
	ctx context.Context,
	filter entity.EntryFilter,
	refs []string,
	entries []entity.Entry,
) error {
	if !filter.WithBalance || len(filter.AccountRefs) != 1 {
		return nil
	}

	balances, err := s.RunningBalances(ctx, filter.AccountRefs[0], refs)
	if err != nil {
		return err
	}

	reconciled, err := s.reconciledRunning(ctx, filter.AccountRefs[0], refs)
	if err != nil {
		return err
	}

	for index := range entries {
		if balance, found := balances[entries[index].Ref]; found {
			entries[index].RunningBalanceMinor = &balance
		}

		if balance, found := reconciled[entries[index].Ref]; found {
			entries[index].ReconciledBalanceMinor = &balance
		}
	}

	return nil
}

// reconciledRunning is the same walk as the book balance, counting only entries a statement has
// accounted for. A window function is what makes it cheap: one read per page, not one per row.

func (s *Store) reconciledRunning(
	ctx context.Context,
	accountRef string,
	entryRefs []string,
) (map[string]int64, error) {
	out := make(map[string]int64, len(entryRefs))

	if accountRef == "" || len(entryRefs) == 0 {
		return out, nil
	}

	args := []any{accountRef}

	for _, ref := range entryRefs {
		args = append(args, ref)
	}

	//nolint:gosec // G202: placeholders() emits only "?" and commas, never caller text
	query := `
		WITH walked AS (
			SELECT p.entry_ref,
			       SUM(CASE WHEN e.reconciled_at IS NOT NULL THEN p.base_amount_minor ELSE 0 END)
			         OVER (ORDER BY e.occurred_on, e.id ROWS UNBOUNDED PRECEDING) AS reconciled_minor
			FROM postings p
			JOIN entries e ON e.ref = p.entry_ref
			WHERE p.account_ref = ?
			  AND e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
		)
		SELECT entry_ref, reconciled_minor FROM walked
		WHERE entry_ref IN (` + placeholders(len(entryRefs)) + `)`

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("select reconciled running balances: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var (
			ref     string
			balance int64
		)

		if scanErr := rows.Scan(&ref, &balance); scanErr != nil {
			return nil, fmt.Errorf("scan reconciled running balance: %w", scanErr)
		}

		out[ref] = balance
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate reconciled running balances: %w", err)
	}

	return out, nil
}

func (s *Store) RunningBalances(
	ctx context.Context,
	accountRef string,
	entryRefs []string,
) (map[string]int64, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.RunningBalances")
	defer endSpan()

	balances := make(map[string]int64, len(entryRefs))

	if accountRef == "" || len(entryRefs) == 0 {
		return balances, nil
	}

	var dirty bool

	err := s.db.QueryRowContext(ctx,
		`SELECT balance_dirty FROM accounts WHERE ref = ?`, accountRef).Scan(&dirty)
	if errors.Is(err, sql.ErrNoRows) {
		return balances, nil
	}

	if err != nil {
		return nil, fmt.Errorf("select account balance: %w", err)
	}

	if dirty {
		if rebuildErr := s.rebuildRunningBalances(ctx, accountRef); rebuildErr != nil {
			return nil, rebuildErr
		}
	}

	args := []any{accountRef}

	for _, ref := range entryRefs {
		args = append(args, ref)
	}

	//nolint:gosec // G202: placeholders() emits only "?" and commas, never caller text
	query := `
		SELECT entry_ref, balance_minor FROM entry_balances
		WHERE account_ref = ? AND entry_ref IN (` + placeholders(len(entryRefs)) + `)`

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("select running balances: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var (
			entryRef string
			balance  int64
		)

		if scanErr := rows.Scan(&entryRef, &balance); scanErr != nil {
			return nil, fmt.Errorf("scan running balance: %w", scanErr)
		}

		balances[entryRef] = balance
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate running balances: %w", err)
	}

	return balances, nil
}

func (s *Store) rebuildRunningBalances(ctx context.Context, accountRef string) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.rebuildRunningBalances")
	defer endSpan()

	return s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		return rebuildRunningBalancesInTx(ctx, tx, accountRef)
	})
}

func (s *Store) rebuildDirtyBalances(ctx context.Context) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.rebuildDirtyBalances")
	defer endSpan()

	refs, err := scanRows(ctx, s.db, "dirty accounts",
		`SELECT ref FROM accounts WHERE balance_dirty = 1`, nil,
		func(scanner interface{ Scan(dest ...any) error }) (string, error) {
			var ref string

			if scanErr := scanner.Scan(&ref); scanErr != nil {
				return "", fmt.Errorf("scan account ref: %w", scanErr)
			}

			return ref, nil
		})
	if err != nil {
		return err
	}

	for _, ref := range refs {
		if rebuildErr := s.rebuildRunningBalances(ctx, ref); rebuildErr != nil {
			return rebuildErr
		}
	}

	return nil
}

func rebuildRunningBalancesInTx(ctx context.Context, tx *sql.Tx, accountRef string) error {
	var dirty bool

	err := tx.QueryRowContext(ctx,
		`SELECT balance_dirty FROM accounts WHERE ref = ?`, accountRef).Scan(&dirty)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("select account balance: %w", err)
	}

	if !dirty {
		return nil
	}

	if _, err = tx.ExecContext(ctx,
		`DELETE FROM entry_balances WHERE account_ref = ?`, accountRef); err != nil {
		return fmt.Errorf("clear running balances: %w", err)
	}

	if _, err = tx.ExecContext(ctx, `
		INSERT INTO entry_balances
			(ref, account_ref, entry_ref, occurred_on, balance_minor)
		SELECT lower(hex(randomblob(16))), a.ref, running.entry_ref,
		       running.occurred_on, running.balance_minor
		FROM (
			SELECT e.id AS entry_id, e.ref AS entry_ref, e.occurred_on AS occurred_on,
			       SUM(SUM(p.base_amount_minor)) OVER (
			           ORDER BY e.occurred_on, e.id
			           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS balance_minor
			FROM postings p
			JOIN entries e ON e.ref = p.entry_ref
			JOIN accounts a ON a.ref = p.account_ref
			WHERE a.ref = ?
			GROUP BY e.id, e.ref, e.occurred_on
		) running
		JOIN accounts a ON a.ref = ?`, accountRef, accountRef); err != nil {
		return fmt.Errorf("rebuild running balances: %w", err)
	}

	if _, err = tx.ExecContext(ctx, `
		UPDATE accounts SET
			balance_minor = COALESCE(
				(SELECT SUM(p.base_amount_minor) FROM postings p WHERE p.account_ref = ?), 0),
			balance_through_on = (
				SELECT MAX(e.occurred_on)
				FROM postings p JOIN entries e ON e.ref = p.entry_ref
				WHERE p.account_ref = ?),
			balance_dirty = 0
		WHERE ref = ?`, accountRef, accountRef, accountRef); err != nil {
		return fmt.Errorf("store account balance: %w", err)
	}

	return nil
}

func (s *Store) postingsByEntryIDs(
	ctx context.Context,
	refs []string,
) (map[string][]entity.Posting, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.postingsByEntryIDs")
	defer endSpan()

	byEntry := make(map[string][]entity.Posting, len(refs))

	if len(refs) == 0 {
		return byEntry, nil
	}

	args := make([]any, 0, len(refs))
	for _, ref := range refs {
		args = append(args, ref)
	}

	//nolint:gosec // G202: placeholders() emits only "?" and commas, never caller text
	query := `
		SELECT p.entry_ref, p.account_ref, p.amount_minor, p.base_amount_minor,
		       p.fx_rate, p.fx_rate_date, p.fx_source
		FROM postings p
		JOIN accounts a ON a.ref = p.account_ref
		WHERE p.entry_ref IN (` + placeholders(len(refs)) + `)
		ORDER BY p.entry_ref, p.id`

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("select postings: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var (
			entryRef string
			p        entity.Posting
			rateDay  sql.NullString
		)

		if err := rows.Scan(&entryRef, &p.AccountRef, &p.AmountMinor,
			&p.BaseAmountMinor, &p.FXRate, &rateDay, &p.FXSource); err != nil {
			return nil, fmt.Errorf("scan posting: %w", err)
		}

		p.FXRateDate = rateDay.String
		byEntry[entryRef] = append(byEntry[entryRef], p)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate postings: %w", err)
	}

	return byEntry, nil
}
