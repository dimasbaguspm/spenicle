//nolint:gosec // dynamic clauses are constant fragments with ? placeholders; every value stays a bound arg
package sqlite

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Store) PayeeInsights(
	ctx context.Context,
	filter entity.AnalyticsFilter,
) ([]entity.PayeeInsight, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.PayeeInsights")
	defer endSpan()

	where, args := analyticsWhere(filter)

	rows, err := s.db.QueryContext(ctx, `
		SELECT COALESCE(e.payee_ref, ''), COALESCE(py.name, ''),
		       SUM(CASE WHEN a.kind = 'expense' THEN p.base_amount_minor ELSE 0 END),
		       SUM(CASE WHEN a.kind = 'income' THEN -p.base_amount_minor ELSE 0 END),
		       COUNT(DISTINCT CASE WHEN a.kind = 'expense' THEN e.ref END),
		       COUNT(DISTINCT CASE WHEN a.kind = 'income' THEN e.ref END),
		       MIN(e.occurred_on), MAX(e.occurred_on)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		LEFT JOIN payees py ON py.ref = e.payee_ref
		WHERE `+where+`
		  AND a.kind IN ('expense', 'income')
		GROUP BY e.payee_ref
		HAVING SUM(CASE WHEN a.kind = 'expense' THEN p.base_amount_minor ELSE 0 END) <> 0
		    OR SUM(CASE WHEN a.kind = 'income' THEN -p.base_amount_minor ELSE 0 END) <> 0
		ORDER BY SUM(CASE WHEN a.kind = 'expense' THEN p.base_amount_minor ELSE 0 END) DESC,
		         SUM(CASE WHEN a.kind = 'income' THEN -p.base_amount_minor ELSE 0 END) DESC`,
		args...)
	if err != nil {
		return nil, fmt.Errorf("select payee insights: %w", err)
	}

	defer func() { _ = rows.Close() }()

	var out []entity.PayeeInsight

	for rows.Next() {
		var insight entity.PayeeInsight

		if scanErr := rows.Scan(&insight.PayeeRef, &insight.PayeeName,
			&insight.SpendMinor, &insight.IncomeMinor,
			&insight.SpendEntries, &insight.IncomeEntries,
			&insight.FirstOccurredOn, &insight.LastOccurredOn); scanErr != nil {
			return nil, fmt.Errorf("scan payee insight: %w", scanErr)
		}

		out = append(out, insight)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate payee insights: %w", err)
	}

	return out, nil
}

func (s *Store) AccountReport(
	ctx context.Context,
	filter, balanceFilter entity.AnalyticsFilter,
) (entity.AccountReport, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AccountReport")
	defer endSpan()

	flows, err := s.AccountFlows(ctx, filter)
	if err != nil {
		return entity.AccountReport{}, err
	}

	report := entity.AccountReport{Flows: flows}

	if report.TransferEntries, report.TransferMinor, err = s.transferTotal(ctx, filter); err != nil {
		return entity.AccountReport{}, err
	}

	if report.NetWorth, err = s.netWorthPoints(ctx, balanceFilter); err != nil {
		return entity.AccountReport{}, err
	}

	return report, nil
}

func (s *Store) transferTotal(
	ctx context.Context,
	filter entity.AnalyticsFilter,
) (int, int64, error) {
	where, args := analyticsWhere(filter)
	query := `
		SELECT COUNT(*), COALESCE(SUM(amount), 0)
		FROM (
			SELECT e.ref AS ref,
			       SUM(CASE WHEN p.base_amount_minor > 0 THEN p.base_amount_minor ELSE 0 END) AS amount
			FROM entries e
			JOIN postings p ON p.entry_ref = e.ref
			JOIN accounts a ON a.ref = p.account_ref
			WHERE ` + where + `
			  AND a.kind IN ('asset', 'liability')
			  AND NOT EXISTS (
			      SELECT 1 FROM postings cp
			      JOIN accounts ca ON ca.ref = cp.account_ref
			      WHERE cp.entry_ref = e.ref AND ca.kind IN ('expense', 'income')
			  )
			GROUP BY e.ref
			HAVING COUNT(DISTINCT a.ref) >= 2
			   AND SUM(CASE WHEN p.base_amount_minor > 0 THEN p.base_amount_minor ELSE 0 END) > 0
		)`

	var (
		entries int
		total   int64
	)

	if err := s.db.QueryRowContext(ctx, query, args...).Scan(&entries, &total); err != nil {
		return 0, 0, fmt.Errorf("select transfer total: %w", err)
	}

	return entries, total, nil
}

func (s *Store) netWorthPoints(
	ctx context.Context,
	filter entity.AnalyticsFilter,
) ([]entity.NetWorthPoint, error) {
	openingQuery := `
		SELECT a.kind, COALESCE(SUM(p.base_amount_minor), 0)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
		  AND a.kind IN ('asset', 'liability')
		  AND e.occurred_on < ?`
	openingArgs := []any{filter.From.Format(constant.DateLayout)}

	if len(filter.AccountRefs) > 0 {
		openingQuery += fmt.Sprintf(" AND a.ref IN (%s)", placeholdersFor(len(filter.AccountRefs)))
		openingArgs = append(openingArgs, stringArgs(filter.AccountRefs)...)
	}

	openingQuery += " GROUP BY a.kind"

	opening, err := s.kindBalanceMap(ctx, openingQuery, openingArgs)
	if err != nil {
		return nil, fmt.Errorf("select opening balances: %w", err)
	}

	monthlyQuery := `
		SELECT substr(e.occurred_on, 1, 7), a.kind, COALESCE(SUM(p.base_amount_minor), 0)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
		  AND a.kind IN ('asset', 'liability')
		  AND e.occurred_on BETWEEN ? AND ?`
	monthlyArgs := []any{
		filter.From.Format(constant.DateLayout),
		filter.To.Format(constant.DateLayout),
	}

	if len(filter.AccountRefs) > 0 {
		monthlyQuery += fmt.Sprintf(" AND a.ref IN (%s)", placeholdersFor(len(filter.AccountRefs)))
		monthlyArgs = append(monthlyArgs, stringArgs(filter.AccountRefs)...)
	}

	monthlyQuery += " GROUP BY substr(e.occurred_on, 1, 7), a.kind"

	monthly, err := s.monthlyKindBalanceMap(ctx, monthlyQuery, monthlyArgs)
	if err != nil {
		return nil, fmt.Errorf("select monthly balances: %w", err)
	}

	assets, liabilities := opening["asset"], opening["liability"]

	var points []entity.NetWorthPoint

	first := time.Date(filter.From.Year(), filter.From.Month(), 1, 0, 0, 0, 0, filter.From.Location())
	for cursor := first; !cursor.After(filter.To); cursor = cursor.AddDate(0, 1, 0) {
		key := cursor.Format(constant.MonthLayout)
		assets += monthly[key+"|asset"]
		liabilities += monthly[key+"|liability"]

		points = append(points, entity.NetWorthPoint{
			Month:            key,
			AssetsMinor:      assets,
			LiabilitiesMinor: -liabilities,
			NetWorthMinor:    assets + liabilities,
		})
	}

	return points, nil
}

func (s *Store) kindBalanceMap(
	ctx context.Context,
	query string,
	args []any,
) (map[string]int64, error) {
	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query kind balances: %w", err)
	}

	defer func() { _ = rows.Close() }()

	out := map[string]int64{}

	for rows.Next() {
		var (
			kind   string
			amount int64
		)

		if scanErr := rows.Scan(&kind, &amount); scanErr != nil {
			return nil, fmt.Errorf("scan kind balance: %w", scanErr)
		}

		out[kind] = amount
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate kind balances: %w", err)
	}

	return out, nil
}

func (s *Store) monthlyKindBalanceMap(
	ctx context.Context,
	query string,
	args []any,
) (map[string]int64, error) {
	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query monthly kind balances: %w", err)
	}

	defer func() { _ = rows.Close() }()

	out := map[string]int64{}

	for rows.Next() {
		var (
			month  string
			kind   string
			amount int64
		)

		if scanErr := rows.Scan(&month, &kind, &amount); scanErr != nil {
			return nil, fmt.Errorf("scan monthly kind balance: %w", scanErr)
		}

		out[month+"|"+kind] = amount
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate monthly kind balances: %w", err)
	}

	return out, nil
}

func (s *Store) HabitReport(
	ctx context.Context,
	filter entity.AnalyticsFilter,
) (entity.HabitReport, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.HabitReport")
	defer endSpan()

	where, args := analyticsWhere(filter)

	report := entity.HabitReport{
		Weekdays: zeroWeekdays(),
		Days:     zeroDays(),
	}

	if err := s.fillHabitBuckets(ctx, where, args, &report); err != nil {
		return entity.HabitReport{}, err
	}

	var err error

	if report.Sources, err = s.habitSources(ctx, where, args); err != nil {
		return entity.HabitReport{}, err
	}

	if report.Largest, err = s.topExpenses(ctx, where, args); err != nil {
		return entity.HabitReport{}, err
	}

	if report.AverageExpenseMinor, err = s.averageExpense(ctx, where, args); err != nil {
		return entity.HabitReport{}, err
	}

	return report, nil
}

func zeroWeekdays() []entity.HabitWeekday {
	out := make([]entity.HabitWeekday, habitWeekdayCount)
	for index := range out {
		out[index].Weekday = index
	}

	return out
}

func zeroDays() []entity.HabitDay {
	out := make([]entity.HabitDay, habitDayCount)
	for index := range out {
		out[index].Day = index + 1
	}

	return out
}

const (
	habitWeekdayCount = 7
	habitDayCount     = 31
)

func (s *Store) fillHabitBuckets(
	ctx context.Context,
	where string,
	args []any,
	report *entity.HabitReport,
) error {
	if err := s.fillWeekdayBuckets(ctx, where, args, report); err != nil {
		return err
	}

	return s.fillDayBuckets(ctx, where, args, report)
}

func (s *Store) fillWeekdayBuckets(
	ctx context.Context,
	where string,
	args []any,
	report *entity.HabitReport,
) error {
	rows, err := s.db.QueryContext(ctx, `
		SELECT (CAST(strftime('%w', e.occurred_on) AS INTEGER) + 6) % 7 AS weekday,
		       COALESCE(SUM(p.base_amount_minor), 0), COUNT(DISTINCT e.ref)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE `+where+`
		  AND a.kind = 'expense'
		GROUP BY weekday`, args...)
	if err != nil {
		return fmt.Errorf("select weekday spend: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var (
			weekday int
			spend   int64
			entries int
		)

		if scanErr := rows.Scan(&weekday, &spend, &entries); scanErr != nil {
			return fmt.Errorf("scan weekday spend: %w", scanErr)
		}

		if weekday >= 0 && weekday < len(report.Weekdays) {
			report.Weekdays[weekday].SpendMinor = spend
			report.Weekdays[weekday].Entries = entries
		}
	}

	if err := rows.Err(); err != nil {
		return fmt.Errorf("iterate weekday spend: %w", err)
	}

	return nil
}

func (s *Store) fillDayBuckets(
	ctx context.Context,
	where string,
	args []any,
	report *entity.HabitReport,
) error {
	rows, err := s.db.QueryContext(ctx, `
		SELECT CAST(strftime('%d', e.occurred_on) AS INTEGER) AS day,
		       COALESCE(SUM(p.base_amount_minor), 0), COUNT(DISTINCT e.ref)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE `+where+`
		  AND a.kind = 'expense'
		GROUP BY day`, args...)
	if err != nil {
		return fmt.Errorf("select day spend: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var (
			day     int
			spend   int64
			entries int
		)

		if scanErr := rows.Scan(&day, &spend, &entries); scanErr != nil {
			return fmt.Errorf("scan day spend: %w", scanErr)
		}

		if day >= 1 && day <= len(report.Days) {
			report.Days[day-1].SpendMinor = spend
			report.Days[day-1].Entries = entries
		}
	}

	if err := rows.Err(); err != nil {
		return fmt.Errorf("iterate day spend: %w", err)
	}

	return nil
}

func (s *Store) habitSources(
	ctx context.Context,
	where string,
	args []any,
) ([]entity.HabitSource, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT e.source,
		       COALESCE(SUM(CASE WHEN a.kind = 'expense' THEN p.base_amount_minor ELSE 0 END), 0),
		       COALESCE(SUM(CASE WHEN a.kind = 'income' THEN -p.base_amount_minor ELSE 0 END), 0),
		       COUNT(DISTINCT e.ref)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		WHERE `+where+`
		  AND a.kind IN ('expense', 'income')
		GROUP BY e.source
		ORDER BY e.source`, args...)
	if err != nil {
		return nil, fmt.Errorf("select source totals: %w", err)
	}

	defer func() { _ = rows.Close() }()

	var out []entity.HabitSource

	for rows.Next() {
		var source entity.HabitSource

		if scanErr := rows.Scan(&source.Source, &source.SpendMinor,
			&source.IncomeMinor, &source.Entries); scanErr != nil {
			return nil, fmt.Errorf("scan source total: %w", scanErr)
		}

		out = append(out, source)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate source totals: %w", err)
	}

	return out, nil
}

func (s *Store) topExpenses(
	ctx context.Context,
	where string,
	args []any,
) ([]entity.TopExpense, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT e.ref, e.occurred_on, COALESCE(e.payee_ref, ''), COALESCE(py.name, ''), e.source,
		       COALESCE((SELECT ac.ref FROM postings pp
		                 JOIN accounts ac ON ac.ref = pp.account_ref
		                 WHERE pp.entry_ref = e.ref AND ac.kind = 'expense'
		                 ORDER BY pp.base_amount_minor DESC LIMIT 1), ''),
		       COALESCE((SELECT ac.name FROM postings pp
		                 JOIN accounts ac ON ac.ref = pp.account_ref
		                 WHERE pp.entry_ref = e.ref AND ac.kind = 'expense'
		                 ORDER BY pp.base_amount_minor DESC LIMIT 1), ''),
		       SUM(p.base_amount_minor)
		FROM postings p
		JOIN entries e ON e.ref = p.entry_ref
		JOIN accounts a ON a.ref = p.account_ref
		LEFT JOIN payees py ON py.ref = e.payee_ref
		WHERE `+where+`
		  AND a.kind = 'expense'
		GROUP BY e.ref
		HAVING SUM(p.base_amount_minor) > 0
		ORDER BY SUM(p.base_amount_minor) DESC, e.occurred_on DESC
		LIMIT 8`, args...)
	if err != nil {
		return nil, fmt.Errorf("select largest expenses: %w", err)
	}

	defer func() { _ = rows.Close() }()

	var out []entity.TopExpense

	for rows.Next() {
		var expense entity.TopExpense

		if scanErr := rows.Scan(&expense.EntryRef, &expense.OccurredOn,
			&expense.PayeeRef, &expense.PayeeName, &expense.Source,
			&expense.CategoryRef, &expense.CategoryName, &expense.AmountMinor); scanErr != nil {
			return nil, fmt.Errorf("scan largest expense: %w", scanErr)
		}

		out = append(out, expense)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate largest expenses: %w", err)
	}

	return out, nil
}

func (s *Store) averageExpense(
	ctx context.Context,
	where string,
	args []any,
) (int64, error) {
	var (
		total sql.NullInt64
		count int
	)

	err := s.db.QueryRowContext(ctx, `
		SELECT COALESCE(SUM(total), 0), COUNT(*)
		FROM (
			SELECT SUM(p.base_amount_minor) AS total
			FROM postings p
			JOIN entries e ON e.ref = p.entry_ref
			JOIN accounts a ON a.ref = p.account_ref
			WHERE `+where+`
			  AND a.kind = 'expense'
			GROUP BY e.ref
			HAVING SUM(p.base_amount_minor) > 0
		)`, args...).Scan(&total, &count)
	if err != nil {
		return 0, fmt.Errorf("select average expense: %w", err)
	}

	if count == 0 {
		return 0, nil
	}

	divisor := int64(count)

	return (total.Int64 + divisor/2) / divisor, nil
}
