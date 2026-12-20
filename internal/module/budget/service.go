package budget

import (
	"context"
	"fmt"
	"math"
	"math/big"
	"sort"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const (
	defaultHistoryMonths = 12
	maxHistoryMonths     = 60
	percentScale         = 100
)

type Service struct {
	store    Store
	accounts Accounts
	spending Spending
	settings Settings
	clock    TimeSource
	loc      *time.Location
}

func New(
	store Store,
	accounts Accounts,
	spending Spending,
	settings Settings,
	clock TimeSource,
	loc *time.Location,
) *Service {
	if loc == nil {
		loc = time.UTC
	}

	return &Service{
		store: store, accounts: accounts, spending: spending, settings: settings,
		clock: clock, loc: loc,
	}
}

var _ Contract = (*Service)(nil)

func (s *Service) List(
	ctx context.Context,
	month time.Time,
	includeArchived bool,
) ([]Summary, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Budget.List")
	defer endSpan()

	from, to := s.monthOrDefault(month)

	versions, err := s.store.ListBudgetVersions(ctx, "")
	if err != nil {
		return nil, err
	}

	spent, err := s.spentInWindow(ctx, from, to)
	if err != nil {
		return nil, err
	}

	groups := groupVersions(versions)
	out := make([]Summary, 0, len(groups))

	for _, group := range groups {
		live, hasLive := liveVersion(group)
		if !hasLive && !includeArchived {
			continue
		}

		identity := live
		if !hasLive {
			identity = group[len(group)-1]
		}

		inForce, found := versionInForce(group, to)
		if !found {
			continue
		}

		out = append(out, s.summaryOf(identity, inForce, from, to, spent[identity.AccountRef]))
	}

	sort.Slice(out, func(i, j int) bool {
		if out[i].AccountName != out[j].AccountName {
			return out[i].AccountName < out[j].AccountName
		}

		return out[i].AccountRef < out[j].AccountRef
	})

	return out, nil
}

func (s *Service) Detail(ctx context.Context, ref string, months int) (Detail, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Budget.Detail")
	defer endSpan()

	row, found, err := s.store.BudgetByRef(ctx, ref)
	if err != nil {
		return Detail{}, err
	}

	if !found {
		return Detail{}, fmt.Errorf("%w: budget %s", entity.ErrNotFound, ref)
	}

	versions, err := s.store.ListBudgetVersions(ctx, row.AccountRef)
	if err != nil {
		return Detail{}, err
	}

	currentFrom, currentTo := s.currentMonthWindow()

	inForce, ok := versionInForce(versions, currentTo)
	if !ok {
		inForce = row
	}

	spent, err := s.spentInWindow(ctx, currentFrom, currentTo)
	if err != nil {
		return Detail{}, err
	}

	detail := Detail{
		Summary: s.summaryOf(row, inForce, currentFrom, currentTo, spent[row.AccountRef]),
	}

	if months <= 0 {
		months = defaultHistoryMonths
	}

	if months > maxHistoryMonths {
		months = maxHistoryMonths
	}

	historyFrom := currentFrom.AddDate(0, -(months - 1), 0)

	monthly, err := s.spentByMonth(ctx, historyFrom, currentTo)
	if err != nil {
		return Detail{}, err
	}

	detail.History = make([]MonthSummary, 0, months)

	for cursor := historyFrom; !cursor.After(currentFrom); cursor = cursor.AddDate(0, 1, 0) {
		from, to := monthWindow(cursor)

		version, found := versionInForce(versions, to)
		if !found {
			continue
		}

		monthSpent := monthly[row.AccountRef][from.Format(constant.MonthLayout)]
		detail.History = append(detail.History, monthSummaryOf(version, from, to, monthSpent))
	}

	return detail, nil
}

func (s *Service) Create(ctx context.Context, in CreateInput) (Summary, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Budget.Create")
	defer endSpan()

	if in.AmountMinor <= 0 {
		return Summary{}, fmt.Errorf("%w: amount_minor must be positive", entity.ErrInvalidBudget)
	}

	account, found, err := s.accounts.AccountByRef(ctx, in.AccountRef)
	if err != nil {
		return Summary{}, err
	}

	if !found {
		return Summary{}, fmt.Errorf("%w: no account %s", entity.ErrInvalidBudget, in.AccountRef)
	}

	if account.Kind != constant.AccountKindExpense {
		return Summary{}, fmt.Errorf("%w: a budget needs an expense category", entity.ErrInvalidBudget)
	}

	if account.Name == constant.SeedExpenseAccount {
		return Summary{}, fmt.Errorf("%w: %s cannot be budgeted", entity.ErrInvalidBudget, account.Name)
	}

	if account.ArchivedAt != nil {
		return Summary{}, fmt.Errorf("%w: category %s is archived", entity.ErrInvalidBudget, account.Name)
	}

	now := s.clock.Now()
	startsOn := s.currentMonthStart(now)

	if !in.StartsOn.IsZero() {
		if in.StartsOn.Day() != 1 {
			return Summary{}, fmt.Errorf("%w: starts_on must be the first day of a month",
				entity.ErrInvalidBudget)
		}

		startsOn = dateOnly(in.StartsOn)

		if startsOn.After(s.currentMonthStart(now)) {
			return Summary{}, fmt.Errorf("%w: starts_on must not be in the future", entity.ErrInvalidBudget)
		}
	}

	currency, err := s.settings.BaseCurrency(ctx)
	if err != nil {
		return Summary{}, err
	}

	created, err := s.store.CreateBudget(ctx, entity.Budget{
		AccountRef:      account.Ref,
		AccountName:     account.Name,
		AccountKind:     account.Kind,
		AccountArchived: account.ArchivedAt != nil,
		AmountMinor:     in.AmountMinor,
		Currency:        currency,
		StartsOn:        startsOn,
	})
	if err != nil {
		return Summary{}, err
	}

	return s.currentSummary(ctx, created)
}

func (s *Service) Patch(ctx context.Context, ref string, in PatchInput) (Summary, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Budget.Patch")
	defer endSpan()

	if err := validatePatch(in); err != nil {
		return Summary{}, err
	}

	current, found, err := s.store.BudgetByRef(ctx, ref)
	if err != nil {
		return Summary{}, err
	}

	if !found {
		return Summary{}, fmt.Errorf("%w: budget %s", entity.ErrNotFound, ref)
	}

	now := s.clock.Now()

	if in.Archived != nil {
		return s.patchArchived(ctx, current, *in.Archived, now)
	}

	return s.patchAmount(ctx, current, *in.AmountMinor, now)
}

func validatePatch(in PatchInput) error {
	if in.AmountMinor == nil && in.Archived == nil {
		return fmt.Errorf("%w: send amount_minor or archived", entity.ErrInvalidBudget)
	}

	if in.AmountMinor != nil && in.Archived != nil {
		return fmt.Errorf("%w: send amount_minor or archived, not both", entity.ErrInvalidBudget)
	}

	return nil
}

func (s *Service) patchArchived(
	ctx context.Context,
	current entity.Budget,
	archived bool,
	now time.Time,
) (Summary, error) {
	if !archived {
		if current.ArchivedAt != nil {
			return Summary{}, fmt.Errorf("%w: an archived budget cannot be restored",
				entity.ErrInvalidState)
		}

		return s.currentSummary(ctx, current)
	}

	if current.ArchivedAt != nil {
		return s.currentSummary(ctx, current)
	}

	saved, exists, err := s.store.ArchiveBudget(ctx, current.Ref, now)
	if err != nil {
		return Summary{}, err
	}

	if !exists {
		return Summary{}, fmt.Errorf("%w: budget %s", entity.ErrNotFound, current.Ref)
	}

	return s.currentSummary(ctx, saved)
}

func (s *Service) patchAmount(
	ctx context.Context,
	current entity.Budget,
	amount int64,
	now time.Time,
) (Summary, error) {
	if amount <= 0 {
		return Summary{}, fmt.Errorf("%w: amount_minor must be positive", entity.ErrInvalidBudget)
	}

	if current.ArchivedAt != nil {
		return Summary{}, fmt.Errorf("%w: budget %s is archived", entity.ErrInvalidState, current.Ref)
	}

	if amount == current.AmountMinor {
		return s.currentSummary(ctx, current)
	}

	replacement := entity.Budget{
		AccountRef:      current.AccountRef,
		AccountName:     current.AccountName,
		AccountKind:     current.AccountKind,
		AccountArchived: current.AccountArchived,
		AmountMinor:     amount,
		Currency:        current.Currency,
		StartsOn:        s.currentMonthStart(now),
	}

	saved, err := s.store.ReplaceBudget(ctx, current, replacement, now)
	if err != nil {
		return Summary{}, err
	}

	return s.currentSummary(ctx, saved)
}

func (s *Service) currentSummary(ctx context.Context, row entity.Budget) (Summary, error) {
	from, to := s.currentMonthWindow()

	spent, err := s.spentInWindow(ctx, from, to)
	if err != nil {
		return Summary{}, err
	}

	return s.summaryOf(row, row, from, to, spent[row.AccountRef]), nil
}

func (s *Service) summaryOf(
	identity, inForce entity.Budget,
	from, to time.Time,
	spent int64,
) Summary {
	return Summary{
		Ref:              identity.Ref,
		AccountRef:       identity.AccountRef,
		AccountName:      identity.AccountName,
		CategoryArchived: identity.AccountArchived,
		BudgetedMinor:    inForce.AmountMinor,
		Currency:         inForce.Currency,
		StartsOn:         inForce.StartsOn,
		Archived:         identity.ArchivedAt != nil,
		CreatedAt:        identity.CreatedAt,
		PeriodFrom:       from,
		PeriodTo:         to,
		SpentMinor:       spent,
		LeftMinor:        inForce.AmountMinor - spent,
		Pct:              Percent(spent, inForce.AmountMinor),
	}
}

func (s *Service) spentInWindow(
	ctx context.Context,
	from, to time.Time,
) (map[string]int64, error) {
	totals, err := s.spending.CategoryTotals(
		ctx, entity.AnalyticsFilter{From: from, To: to}, constant.AccountKindExpense,
	)
	if err != nil {
		return nil, err
	}

	out := make(map[string]int64, len(totals))
	for _, total := range totals {
		out[total.AccountRef] = total.AmountMinor
	}

	return out, nil
}

func (s *Service) spentByMonth(
	ctx context.Context,
	from, to time.Time,
) (map[string]map[string]int64, error) {
	totals, err := s.spending.CategoryTotalsByMonth(
		ctx, entity.AnalyticsFilter{From: from, To: to}, constant.AccountKindExpense,
	)
	if err != nil {
		return nil, err
	}

	out := make(map[string]map[string]int64, len(totals))
	for _, group := range totals {
		months := make(map[string]int64, len(group.Months))
		for _, month := range group.Months {
			months[month.Month] = month.AmountMinor
		}

		out[group.AccountRef] = months
	}

	return out, nil
}

func (s *Service) monthOrDefault(month time.Time) (time.Time, time.Time) {
	if month.IsZero() {
		return s.currentMonthWindow()
	}

	return monthWindow(dateOnly(month))
}

func (s *Service) currentMonthWindow() (time.Time, time.Time) {
	return monthWindow(s.currentMonthStart(s.clock.Now()))
}

func (s *Service) currentMonthStart(now time.Time) time.Time {
	local := now.In(s.loc)

	return time.Date(local.Year(), local.Month(), 1, 0, 0, 0, 0, time.UTC)
}

func monthWindow(month time.Time) (time.Time, time.Time) {
	from := time.Date(month.Year(), month.Month(), 1, 0, 0, 0, 0, time.UTC)
	to := from.AddDate(0, 1, -1)

	return from, to
}

func dateOnly(value time.Time) time.Time {
	return time.Date(value.Year(), value.Month(), value.Day(), 0, 0, 0, 0, time.UTC)
}

func groupVersions(versions []entity.Budget) [][]entity.Budget {
	out := make([][]entity.Budget, 0)

	for _, version := range versions {
		if len(out) == 0 || out[len(out)-1][0].AccountRef != version.AccountRef {
			out = append(out, []entity.Budget{version})

			continue
		}

		out[len(out)-1] = append(out[len(out)-1], version)
	}

	return out
}

func liveVersion(versions []entity.Budget) (entity.Budget, bool) {
	for _, version := range versions {
		if version.ArchivedAt == nil {
			return version, true
		}
	}

	return entity.Budget{}, false
}

func versionInForce(versions []entity.Budget, periodTo time.Time) (entity.Budget, bool) {
	var (
		chosen entity.Budget
		found  bool
	)

	for _, version := range versions {
		if version.StartsOn.After(periodTo) {
			continue
		}

		if !found || !version.StartsOn.Before(chosen.StartsOn) {
			chosen = version
			found = true
		}
	}

	return chosen, found
}

func monthSummaryOf(
	version entity.Budget,
	from, to time.Time,
	spent int64,
) MonthSummary {
	return MonthSummary{
		PeriodFrom:    from,
		PeriodTo:      to,
		BudgetedMinor: version.AmountMinor,
		SpentMinor:    spent,
		LeftMinor:     version.AmountMinor - spent,
		Pct:           Percent(spent, version.AmountMinor),
	}
}

// Percent is spent/budgeted as a whole percent, rounded half away from zero; a refund can
// make it negative. Over-budget is carried by a negative LeftMinor, not by the rounding of Pct.
func Percent(spent, budgeted int64) int64 {
	if budgeted <= 0 {
		return 0
	}

	ratio := new(big.Rat).SetFrac(
		new(big.Int).Mul(big.NewInt(spent), big.NewInt(percentScale)),
		big.NewInt(budgeted),
	)

	numerator := new(big.Int).Set(ratio.Num())
	denominator := new(big.Int).Set(ratio.Denom())

	quotient, remainder := new(big.Int).QuoRem(numerator, denominator, new(big.Int))

	twice := new(big.Int).Abs(remainder)
	twice.Lsh(twice, 1)

	if twice.Cmp(denominator) >= 0 {
		if numerator.Sign() < 0 {
			quotient.Sub(quotient, big.NewInt(1))
		} else {
			quotient.Add(quotient, big.NewInt(1))
		}
	}

	if !quotient.IsInt64() {
		if quotient.Sign() < 0 {
			return math.MinInt64
		}

		return math.MaxInt64
	}

	return quotient.Int64()
}
