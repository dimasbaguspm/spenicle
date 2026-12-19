package sqlite

import (
	"context"
	"database/sql"
	"fmt"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type runningBalance struct {
	book       int64
	reconciled int64
	countable  bool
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

	walked, err := s.runningBalances(ctx, filter.AccountRefs[0], refs)
	if err != nil {
		return err
	}

	for index := range entries {
		walk, found := walked[entries[index].Ref]
		if !found {
			continue
		}

		book := walk.book
		entries[index].RunningBalanceMinor = &book

		if walk.countable {
			reconciled := walk.reconciled
			entries[index].ReconciledBalanceMinor = &reconciled
		}
	}

	return nil
}

// runningBalances walks the account's postings once for the page. The book balance includes
// every entry; the reconciled balance counts only ticked-off entries outside a reversal, and
// is omitted for the reversed pairs themselves.
func (s *Store) runningBalances(
	ctx context.Context,
	accountRef string,
	entryRefs []string,
) (map[string]runningBalance, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.runningBalances")
	defer endSpan()

	out := make(map[string]runningBalance, len(entryRefs))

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
			SELECT e.ref AS entry_ref,
			       CASE WHEN e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
			            THEN 1 ELSE 0 END AS countable,
			       SUM(SUM(p.base_amount_minor)) OVER (
			           ORDER BY e.occurred_on, e.id
			           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS balance_minor,
			       SUM(SUM(CASE WHEN e.reconciled_at IS NOT NULL
			                         AND e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
			                    THEN p.base_amount_minor ELSE 0 END)) OVER (
			           ORDER BY e.occurred_on, e.id
			           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS reconciled_minor
			FROM postings p
			JOIN entries e ON e.ref = p.entry_ref
			WHERE p.account_ref = ?
			GROUP BY e.id, e.ref, e.occurred_on, e.reversed_at, e.reversal_of_ref, e.reconciled_at
		)
		SELECT entry_ref, countable, balance_minor, reconciled_minor
		FROM walked
		WHERE entry_ref IN (` + placeholders(len(entryRefs)) + `)`

	err := scanEach(ctx, s.db, "running balances", query, args, func(row rowScanner) error {
		var (
			ref       string
			countable int
			walk      runningBalance
		)

		if scanErr := row.Scan(&ref, &countable, &walk.book, &walk.reconciled); scanErr != nil {
			return fmt.Errorf("scan running balance: %w", scanErr)
		}

		walk.countable = countable == 1
		out[ref] = walk

		return nil
	})
	if err != nil {
		return nil, err
	}

	return out, nil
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

	err := scanEach(ctx, s.db, "postings", query, args, func(row rowScanner) error {
		var (
			entryRef string
			p        entity.Posting
			rateDay  sql.NullString
		)

		if scanErr := row.Scan(&entryRef, &p.AccountRef, &p.AmountMinor,
			&p.BaseAmountMinor, &p.FXRate, &rateDay, &p.FXSource); scanErr != nil {
			return fmt.Errorf("scan posting: %w", scanErr)
		}

		p.FXRateDate = rateDay.String
		byEntry[entryRef] = append(byEntry[entryRef], p)

		return nil
	})
	if err != nil {
		return nil, err
	}

	return byEntry, nil
}
