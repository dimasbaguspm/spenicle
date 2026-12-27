//nolint:gosec // dynamic clauses are constant fragments with ? placeholders; every value stays a bound arg
package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func analyticsWhere(filter entity.AnalyticsFilter) (string, []any) {
	const alias = "e"

	clauses := []string{
		alias + ".reversed_at IS NULL",
		alias + ".reversal_of_ref IS NULL",
		alias + ".occurred_on BETWEEN ? AND ?",
		"NOT EXISTS (SELECT 1 FROM postings xp JOIN accounts xa ON xa.ref = xp.account_ref " +
			"WHERE xp.entry_ref = " + alias + ".ref AND xa.kind = 'equity')",
	}
	args := []any{filter.From.Format(constant.DateLayout), filter.To.Format(constant.DateLayout)}

	if len(filter.AccountRefs) > 0 {
		clauses = append(clauses, fmt.Sprintf(
			"EXISTS (SELECT 1 FROM postings fp WHERE fp.entry_ref = %s.ref AND fp.account_ref IN (%s))",
			alias, placeholders(len(filter.AccountRefs)),
		))
		args = append(args, toAny(filter.AccountRefs)...)
	}

	if len(filter.CategoryRefs) > 0 {
		clauses = append(clauses, fmt.Sprintf(
			"EXISTS (SELECT 1 FROM postings fp JOIN accounts fa ON fa.ref = fp.account_ref "+
				"WHERE fp.entry_ref = %s.ref AND fp.account_ref IN (%s) "+
				"AND fa.kind IN ('expense', 'income'))",
			alias, placeholders(len(filter.CategoryRefs)),
		))
		args = append(args, toAny(filter.CategoryRefs)...)
	}

	if len(filter.PayeeRefs) > 0 {
		clauses = append(clauses, fmt.Sprintf(
			"%s.payee_ref IN (%s)", alias, placeholders(len(filter.PayeeRefs)),
		))
		args = append(args, toAny(filter.PayeeRefs)...)
	}

	if len(filter.Sources) > 0 {
		clauses = append(clauses, fmt.Sprintf(
			"%s.source IN (%s)", alias, placeholders(len(filter.Sources)),
		))
		args = append(args, toAny(filter.Sources)...)
	}

	return strings.Join(clauses, " AND "), args
}

func (s *Store) MonthlyTotals(
	ctx context.Context,
	filter entity.AnalyticsFilter,
) ([]entity.MonthTotal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MonthlyTotals")
	defer endSpan()

	where, args := analyticsWhere(filter)

	//nolint:gosec // where concatenates constant clauses and ? placeholders; every value stays a bound arg
	//nolint:gosec // where concatenates constant clauses and ? placeholders; every value stays a bound arg
	out, err := scanRows(ctx, s.db, "monthly totals", `
		SELECT substr(e.occurred_on, 1, 7) AS month,
		       SUM(CASE WHEN a.kind = 'expense' THEN p.base_amount_minor ELSE 0 END),
		       SUM(CASE WHEN a.kind = 'income' THEN -p.base_amount_minor ELSE 0 END)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE `+where+`
		GROUP BY month
		ORDER BY month`, args,
		func(row rowScanner) (entity.MonthTotal, error) {
			var total entity.MonthTotal
			if scanErr := row.Scan(&total.Month, &total.SpendMinor, &total.IncomeMinor); scanErr != nil {
				return entity.MonthTotal{}, fmt.Errorf("scan monthly total: %w", scanErr)
			}

			total.NetMinor = total.Net()

			return total, nil
		})
	if err != nil {
		return nil, err
	}

	// The series is a calendar, not a list of the months that happened to move: a month
	// with no postings is a zero, which is what a chart and a running total both need.
	return fillMonths(filter.From, filter.To, out), nil
}

func fillMonths(from, to time.Time, totals []entity.MonthTotal) []entity.MonthTotal {
	byMonth := make(map[string]entity.MonthTotal, len(totals))
	for _, total := range totals {
		byMonth[total.Month] = total
	}

	filled := make([]entity.MonthTotal, 0, len(totals)+1)

	first := time.Date(from.Year(), from.Month(), 1, 0, 0, 0, 0, from.Location())
	for cursor := first; !cursor.After(to); cursor = cursor.AddDate(0, 1, 0) {
		key := cursor.Format(constant.MonthLayout)

		total, found := byMonth[key]
		if !found {
			total = entity.MonthTotal{Month: key}
		}

		filled = append(filled, total)
	}

	return filled
}

func (s *Store) CategoryTotals(
	ctx context.Context,
	filter entity.AnalyticsFilter,
	kind string,
) ([]entity.CategoryTotal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CategoryTotals")
	defer endSpan()

	where, args := analyticsWhere(filter)

	//nolint:gosec // where concatenates constant clauses and ? placeholders; every value stays a bound arg
	return scanRows(ctx, s.db, "category totals", `
		SELECT a.ref, a.name, a.kind, SUM(p.base_amount_minor),
		       MIN(e.occurred_on), MAX(e.occurred_on)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE `+where+`
		  AND a.kind = ?
		GROUP BY a.ref
		HAVING SUM(p.base_amount_minor) <> 0
		ORDER BY SUM(p.base_amount_minor) DESC`, append(args, kind), scanCategoryTotal)
}

func (s *Store) CategoryTotalsByRoot(
	ctx context.Context,
	filter entity.AnalyticsFilter,
	kind string,
) ([]entity.CategoryTotal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CategoryTotalsByRoot")
	defer endSpan()

	where, args := analyticsWhere(filter)

	//nolint:gosec // where concatenates constant clauses and ? placeholders; every value stays a bound arg
	return scanRows(ctx, s.db, "category roll-up", `
		WITH RECURSIVE tree(ref, root_ref) AS (
			SELECT ref, ref FROM accounts WHERE parent_ref IS NULL
			UNION ALL
			SELECT a.ref, tree.root_ref FROM accounts a JOIN tree ON a.parent_ref = tree.ref
		)
		SELECT root.ref, root.name, root.kind, SUM(p.base_amount_minor),
		       MIN(e.occurred_on), MAX(e.occurred_on)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN tree ON tree.ref = p.account_ref
		JOIN accounts root ON root.ref = tree.root_ref
		WHERE `+where+`
		  AND root.kind = ?
		GROUP BY root.ref
		HAVING SUM(p.base_amount_minor) <> 0
		ORDER BY SUM(p.base_amount_minor) DESC`, append(args, kind), scanCategoryTotal)
}

func (s *Store) CategoryTotalsByMonth(
	ctx context.Context,
	filter entity.AnalyticsFilter,
	kind string,
) ([]entity.CategoryMonthlyTotal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CategoryTotalsByMonth")
	defer endSpan()

	where, args := analyticsWhere(filter)

	var out []entity.CategoryMonthlyTotal

	//nolint:gosec // where concatenates constant clauses and ? placeholders; every value stays a bound arg
	err := scanEach(ctx, s.db, "category months", `
		SELECT a.ref, a.name, substr(e.occurred_on, 1, 7), SUM(p.base_amount_minor)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE `+where+`
		  AND a.kind = ?
		GROUP BY a.ref, substr(e.occurred_on, 1, 7)
		HAVING SUM(p.base_amount_minor) <> 0
		ORDER BY a.name, substr(e.occurred_on, 1, 7)`, append(args, kind),
		func(row rowScanner) error {
			var (
				ref   string
				name  string
				total entity.CategoryMonthTotal
			)

			if scanErr := row.Scan(&ref, &name, &total.Month, &total.AmountMinor); scanErr != nil {
				return fmt.Errorf("scan category month: %w", scanErr)
			}

			if len(out) == 0 || out[len(out)-1].AccountRef != ref {
				out = append(out, entity.CategoryMonthlyTotal{AccountRef: ref, AccountName: name})
			}

			out[len(out)-1].Months = append(out[len(out)-1].Months, total)

			return nil
		})
	if err != nil {
		return nil, err
	}

	return out, nil
}

func scanCategoryTotal(row rowScanner) (entity.CategoryTotal, error) {
	var total entity.CategoryTotal

	if err := row.Scan(&total.AccountRef, &total.AccountName, &total.Kind,
		&total.AmountMinor, &total.FirstOccurredOn, &total.LastOccurredOn); err != nil {
		return entity.CategoryTotal{}, fmt.Errorf("scan category total: %w", err)
	}

	return total, nil
}

func (s *Store) CaptureCount(
	ctx context.Context,
	from, to time.Time,
	status string,
) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CaptureCount")
	defer endSpan()

	var count int

	if err := s.db.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM captures
		WHERE status = ? AND received_at >= ? AND received_at < ?`,
		status,
		from.Format(constant.TimestampLayout),
		to.AddDate(0, 0, 1).Format(constant.TimestampLayout),
	).Scan(&count); err != nil {
		return 0, fmt.Errorf("count captures %q: %w", status, err)
	}

	return count, nil
}

func (s *Store) PayeeTotals(
	ctx context.Context,
	filter entity.AnalyticsFilter,
	kind string,
) ([]entity.PayeeTotal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.PayeeTotals")
	defer endSpan()

	where, args := analyticsWhere(filter)

	return scanRows(ctx, s.db, "payee totals", `
		SELECT COALESCE(e.payee_ref, ''), COALESCE(py.name, ''), SUM(p.base_amount_minor)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		LEFT JOIN payees py ON py.ref = e.payee_ref
		WHERE `+where+`
		  AND a.kind = ?
		GROUP BY e.payee_ref
		HAVING SUM(p.base_amount_minor) <> 0
		ORDER BY SUM(p.base_amount_minor) DESC`, append(args, kind),
		func(row rowScanner) (entity.PayeeTotal, error) {
			var total entity.PayeeTotal
			if err := row.Scan(&total.PayeeRef, &total.PayeeName, &total.AmountMinor); err != nil {
				return entity.PayeeTotal{}, fmt.Errorf("scan payee total: %w", err)
			}

			return total, nil
		})
}

func (s *Store) AccountFlows(
	ctx context.Context,
	filter entity.AnalyticsFilter,
) ([]entity.AccountFlow, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AccountFlows")
	defer endSpan()

	where, args := analyticsWhere(filter)
	where += " AND a.kind IN ('asset', 'liability')"

	if len(filter.AccountRefs) > 0 {
		where += fmt.Sprintf(" AND a.ref IN (%s)", placeholders(len(filter.AccountRefs)))
		args = append(args, toAny(filter.AccountRefs)...)
	}

	return scanRows(ctx, s.db, "account flows", `
		SELECT a.ref, a.name, a.kind,
		       SUM(CASE WHEN p.base_amount_minor > 0 THEN p.base_amount_minor ELSE 0 END),
		       SUM(CASE WHEN p.base_amount_minor < 0 THEN -p.base_amount_minor ELSE 0 END),
		       SUM(p.base_amount_minor)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE `+where+`
		GROUP BY a.ref
		ORDER BY SUM(p.base_amount_minor) DESC`, args,
		func(row rowScanner) (entity.AccountFlow, error) {
			var flow entity.AccountFlow
			if err := row.Scan(&flow.AccountRef, &flow.AccountName, &flow.Kind,
				&flow.InflowMinor, &flow.OutflowMinor, &flow.NetMinor); err != nil {
				return entity.AccountFlow{}, fmt.Errorf("scan account flow: %w", err)
			}

			return flow, nil
		})
}

func (s *Store) LedgerStats(
	ctx context.Context,
	filter entity.AnalyticsFilter,
) (entity.LedgerStats, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.LedgerStats")
	defer endSpan()

	where, args := analyticsWhere(filter)

	var stats entity.LedgerStats

	if err := s.db.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM entries e
		WHERE `+where, args...).Scan(&stats.Entries); err != nil {
		return entity.LedgerStats{}, fmt.Errorf("count entries: %w", err)
	}

	err := s.db.QueryRowContext(ctx, `
		SELECT e.occurred_on, SUM(p.base_amount_minor)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE `+where+`
		  AND a.kind = 'expense'
		GROUP BY e.occurred_on
		ORDER BY SUM(p.base_amount_minor) DESC
		LIMIT 1`, args...).Scan(&stats.BusiestOn, &stats.BusiestSpend)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return entity.LedgerStats{}, fmt.Errorf("select busiest day: %w", err)
	}

	return stats, nil
}

func (s *Store) FocusMonths(
	ctx context.Context,
	ref string,
	from, to time.Time,
) ([]entity.MonthTotal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.FocusMonths")
	defer endSpan()

	return scanRows(ctx, s.db, "focus months", `
		SELECT substr(e.occurred_on, 1, 7) AS month,
		       SUM(CASE WHEN money.amount_minor < 0 THEN -money.base_amount_minor ELSE 0 END),
		       SUM(CASE WHEN money.amount_minor > 0 THEN money.base_amount_minor ELSE 0 END)
		FROM entries e
		JOIN postings money ON money.entry_ref = e.ref
		                   AND money.account_ref IN (
		                         SELECT ref FROM accounts WHERE kind IN ('asset','liability','equity'))
		WHERE e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
		  AND (e.payee_ref = ?
		       OR EXISTS (SELECT 1 FROM postings p
		                  WHERE p.entry_ref = e.ref AND p.account_ref = ?))
		  AND e.occurred_on BETWEEN ? AND ?
		GROUP BY month
		ORDER BY month`,
		[]any{ref, ref, from.Format(constant.DateLayout), to.Format(constant.DateLayout)},
		func(row rowScanner) (entity.MonthTotal, error) {
			var total entity.MonthTotal
			if scanErr := row.Scan(&total.Month, &total.SpendMinor, &total.IncomeMinor); scanErr != nil {
				return entity.MonthTotal{}, fmt.Errorf("scan focus month: %w", scanErr)
			}

			total.NetMinor = total.Net()

			return total, nil
		})
}
