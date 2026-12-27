package sqlite_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type workspaceFixture struct {
	store     *sqlite.Store
	cash      entity.Account
	savings   entity.Account
	card      entity.Account
	food      entity.Account
	transport entity.Account
	salary    entity.Account
	equity    entity.Account
	alice     entity.Payee
	bob       entity.Payee
}

func newWorkspaceFixture(t *testing.T) workspaceFixture {
	t.Helper()

	store := newStore(t)
	alice, err := store.CreatePayee(t.Context(), entity.Payee{Name: "Alice"})
	if err != nil {
		t.Fatalf("create alice: %v", err)
	}

	bob, err := store.CreatePayee(t.Context(), entity.Payee{Name: "Bob"})
	if err != nil {
		t.Fatalf("create bob: %v", err)
	}

	return workspaceFixture{
		store:     store,
		cash:      createAccountNamed(t, store, "Cash", "asset"),
		savings:   createAccountNamed(t, store, "Savings", "asset"),
		card:      createAccountNamed(t, store, "Card", "liability"),
		food:      createAccountNamed(t, store, "Food", "expense"),
		transport: createAccountNamed(t, store, "Transport", "expense"),
		salary:    createAccountNamed(t, store, "Salary", "income"),
		equity:    createAccountNamed(t, store, "Equity", "equity"),
		alice:     alice,
		bob:       bob,
	}
}

func analyticsWindow(from, to time.Time) entity.AnalyticsFilter {
	return entity.AnalyticsFilter{From: from, To: to}
}

func postWorkspaceEntry(
	t *testing.T,
	store *sqlite.Store,
	on time.Time,
	payeeRef, source string,
	postings ...entity.Posting,
) entity.Entry {
	t.Helper()

	entry, err := entity.NewEntry(entity.Entry{
		OccurredOn: on,
		Currency:   "IDR",
		PayeeRef:   payeeRef,
		Source:     source,
		Postings:   postings,
	})
	if err != nil {
		t.Fatalf("new entry: %v", err)
	}

	saved, err := store.InsertEntry(t.Context(), entry)
	if err != nil {
		t.Fatalf("insert entry: %v", err)
	}

	return saved
}

func posting(account entity.Account, amount int64) entity.Posting {
	return entity.Posting{
		AccountRef:      account.Ref,
		AmountMinor:     amount,
		BaseAmountMinor: amount,
	}
}

func populateWorkspace(t *testing.T) workspaceFixture {
	t.Helper()

	fixture := newWorkspaceFixture(t)

	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC),
		fixture.alice.Ref, "manual", posting(fixture.food, 10_000), posting(fixture.cash, -10_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 15, 0, 0, 0, 0, time.UTC),
		fixture.bob.Ref, "statement", posting(fixture.transport, 5_000), posting(fixture.savings, -5_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 2, 2, 0, 0, 0, 0, time.UTC),
		fixture.bob.Ref, "recurring", posting(fixture.cash, 50_000), posting(fixture.salary, -50_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 20, 0, 0, 0, 0, time.UTC),
		"", "adjustment", posting(fixture.cash, -20_000), posting(fixture.savings, 20_000))

	reversed := postWorkspaceEntry(t, fixture.store, time.Date(2026, 2, 20, 0, 0, 0, 0, time.UTC),
		fixture.alice.Ref, "statement", posting(fixture.food, 7_000), posting(fixture.cash, -7_000))
	if _, err := fixture.store.ReverseEntry(t.Context(), reversed.Ref, "test", reversed.CreatedAt); err != nil {
		t.Fatalf("reverse entry: %v", err)
	}

	return fixture
}

func monthTotalsByMonth(totals []entity.MonthTotal) map[string]entity.MonthTotal {
	out := make(map[string]entity.MonthTotal, len(totals))
	for _, total := range totals {
		out[total.Month] = total
	}

	return out
}

func TestAnalyticsFilterScopesEntriesAcrossDimensions(t *testing.T) {
	fixture := populateWorkspace(t)
	janTo := time.Date(2026, 2, 28, 0, 0, 0, 0, time.UTC)

	tests := []struct {
		name      string
		filter    entity.AnalyticsFilter
		wantSpend map[string]int64
		wantIn    map[string]int64
	}{
		{
			name:      "no filter reads the live ledger",
			filter:    entity.AnalyticsFilter{From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), To: janTo},
			wantSpend: map[string]int64{"2026-01": 15_000, "2026-02": 0},
			wantIn:    map[string]int64{"2026-01": 0, "2026-02": 50_000},
		},
		{
			name: "one account includes every entry touching it",
			filter: entity.AnalyticsFilter{
				From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), To: janTo,
				AccountRefs: []string{fixture.cash.Ref},
			},
			wantSpend: map[string]int64{"2026-01": 10_000, "2026-02": 0},
			wantIn:    map[string]int64{"2026-01": 0, "2026-02": 50_000},
		},
		{
			name: "one savings account leaves cash spending out",
			filter: entity.AnalyticsFilter{
				From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), To: janTo,
				AccountRefs: []string{fixture.savings.Ref},
			},
			wantSpend: map[string]int64{"2026-01": 5_000, "2026-02": 0},
			wantIn:    map[string]int64{"2026-01": 0, "2026-02": 0},
		},
		{
			name: "category matches entries with that category leg",
			filter: entity.AnalyticsFilter{
				From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), To: janTo,
				CategoryRefs: []string{fixture.food.Ref},
			},
			wantSpend: map[string]int64{"2026-01": 10_000, "2026-02": 0},
			wantIn:    map[string]int64{"2026-01": 0, "2026-02": 0},
		},
		{
			name: "payee narrows both directions",
			filter: entity.AnalyticsFilter{
				From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), To: janTo,
				PayeeRefs: []string{fixture.bob.Ref},
			},
			wantSpend: map[string]int64{"2026-01": 5_000, "2026-02": 0},
			wantIn:    map[string]int64{"2026-01": 0, "2026-02": 50_000},
		},
		{
			name: "source keeps only entries written by that route",
			filter: entity.AnalyticsFilter{
				From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), To: janTo,
				Sources: []string{"statement"},
			},
			wantSpend: map[string]int64{"2026-01": 5_000, "2026-02": 0},
			wantIn:    map[string]int64{"2026-01": 0, "2026-02": 0},
		},
		{
			name: "dimensions combine with and",
			filter: entity.AnalyticsFilter{
				From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), To: janTo,
				AccountRefs: []string{fixture.savings.Ref},
				PayeeRefs:   []string{fixture.bob.Ref},
				Sources:     []string{"statement"},
			},
			wantSpend: map[string]int64{"2026-01": 5_000, "2026-02": 0},
			wantIn:    map[string]int64{"2026-01": 0, "2026-02": 0},
		},
		{
			name: "the window still bounds every filter",
			filter: entity.AnalyticsFilter{
				From: time.Date(2026, 1, 15, 0, 0, 0, 0, time.UTC),
				To:   time.Date(2026, 1, 31, 0, 0, 0, 0, time.UTC),
			},
			wantSpend: map[string]int64{"2026-01": 5_000},
			wantIn:    map[string]int64{"2026-01": 0},
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			totals, err := fixture.store.MonthlyTotals(t.Context(), testCase.filter)
			if err != nil {
				t.Fatalf("monthly totals: %v", err)
			}

			byMonth := monthTotalsByMonth(totals)
			if len(byMonth) != len(testCase.wantSpend) {
				t.Fatalf("months = %v, want %v", totals, testCase.wantSpend)
			}

			for month, wantSpend := range testCase.wantSpend {
				got, ok := byMonth[month]
				if !ok {
					t.Fatalf("month %s missing from %v", month, totals)
				}

				if got.SpendMinor != wantSpend || got.IncomeMinor != testCase.wantIn[month] {
					t.Fatalf("%s = spend %d income %d, want spend %d income %d",
						month, got.SpendMinor, got.IncomeMinor, wantSpend, testCase.wantIn[month])
				}
			}
		})
	}
}

func TestPayeeInsightsSummarizeCountsAndAverage(t *testing.T) {
	fixture := populateWorkspace(t)
	filter := entity.AnalyticsFilter{
		From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
		To:   time.Date(2026, 2, 28, 0, 0, 0, 0, time.UTC),
	}

	insights, err := fixture.store.PayeeInsights(t.Context(), filter)
	if err != nil {
		t.Fatalf("payee insights: %v", err)
	}

	requireEqual(t, "payee rows", len(insights), 2)
	requireEqual(t, "alice", insights[0], entity.PayeeInsight{
		PayeeRef:        fixture.alice.Ref,
		PayeeName:       "Alice",
		SpendMinor:      10_000,
		IncomeMinor:     0,
		SpendEntries:    1,
		IncomeEntries:   0,
		FirstOccurredOn: "2026-01-10",
		LastOccurredOn:  "2026-01-10",
	})
	requireEqual(t, "bob", insights[1], entity.PayeeInsight{
		PayeeRef:        fixture.bob.Ref,
		PayeeName:       "Bob",
		SpendMinor:      5_000,
		IncomeMinor:     50_000,
		SpendEntries:    1,
		IncomeEntries:   1,
		FirstOccurredOn: "2026-01-15",
		LastOccurredOn:  "2026-02-02",
	})
}

func TestAccountReportSplitsTransfersAndBuildsNetWorth(t *testing.T) {
	fixture := newWorkspaceFixture(t)
	ctx := t.Context()

	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
		"", "adjustment", posting(fixture.cash, 100_000), posting(fixture.equity, -100_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC),
		fixture.alice.Ref, "manual", posting(fixture.food, 10_000), posting(fixture.cash, -10_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 15, 0, 0, 0, 0, time.UTC),
		"", "adjustment", posting(fixture.cash, -20_000), posting(fixture.savings, 20_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC),
		fixture.bob.Ref, "manual", posting(fixture.cash, 50_000), posting(fixture.salary, -50_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 2, 5, 0, 0, 0, 0, time.UTC),
		fixture.alice.Ref, "manual", posting(fixture.food, 5_000), posting(fixture.card, -5_000))

	filter := entity.AnalyticsFilter{
		From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
		To:   time.Date(2026, 2, 28, 0, 0, 0, 0, time.UTC),
	}

	report, err := fixture.store.AccountReport(ctx, filter, filter)
	if err != nil {
		t.Fatalf("account report: %v", err)
	}

	requireEqual(t, "transfer entries", report.TransferEntries, 1)
	requireEqual(t, "transfer minor", report.TransferMinor, int64(20_000))
	requireEqual(t, "net worth points", len(report.NetWorth), 2)
	requireEqual(t, "january", report.NetWorth[0], entity.NetWorthPoint{
		Month: "2026-01", AssetsMinor: 90_000, LiabilitiesMinor: 0, NetWorthMinor: 90_000,
	})
	requireEqual(t, "february", report.NetWorth[1], entity.NetWorthPoint{
		Month: "2026-02", AssetsMinor: 140_000, LiabilitiesMinor: 5_000, NetWorthMinor: 135_000,
	})

	flows := map[string]entity.AccountFlow{}
	for _, flow := range report.Flows {
		flows[flow.AccountRef] = flow
	}

	requireEqual(t, "flow rows", len(flows), 3)
	requireEqual(t, "cash", flows[fixture.cash.Ref], entity.AccountFlow{
		AccountRef: fixture.cash.Ref, AccountName: "Cash", Kind: "asset",
		InflowMinor: 50_000, OutflowMinor: 30_000, NetMinor: 20_000,
	})

	narrowedFilter := filter
	narrowedFilter.AccountRefs = []string{fixture.cash.Ref}
	narrowed, err := fixture.store.AccountReport(ctx, narrowedFilter, narrowedFilter)
	if err != nil {
		t.Fatalf("narrowed account report: %v", err)
	}

	requireEqual(t, "narrowed flows", len(narrowed.Flows), 1)
	requireEqual(t, "narrowed flow ref", narrowed.Flows[0].AccountRef, fixture.cash.Ref)
	requireEqual(t, "narrowed net worth", len(narrowed.NetWorth), 2)
	requireEqual(t, "narrowed january", narrowed.NetWorth[0].AssetsMinor, int64(70_000))
	requireEqual(t, "narrowed february", narrowed.NetWorth[1].AssetsMinor, int64(120_000))
}

func TestHabitReportGroupsWeekdaysDaysAndSources(t *testing.T) {
	fixture := newWorkspaceFixture(t)
	ctx := t.Context()

	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 5, 0, 0, 0, 0, time.UTC),
		fixture.alice.Ref, "manual", posting(fixture.food, 10_000), posting(fixture.cash, -10_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 5, 0, 0, 0, 0, time.UTC),
		fixture.bob.Ref, "recurring", posting(fixture.transport, 5_000), posting(fixture.cash, -5_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 6, 0, 0, 0, 0, time.UTC),
		fixture.bob.Ref, "statement", posting(fixture.food, 7_000), posting(fixture.cash, -7_000))
	postWorkspaceEntry(t, fixture.store, time.Date(2026, 1, 6, 0, 0, 0, 0, time.UTC),
		fixture.bob.Ref, "recurring", posting(fixture.cash, 50_000), posting(fixture.salary, -50_000))

	report, err := fixture.store.HabitReport(ctx, entity.AnalyticsFilter{
		From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
		To:   time.Date(2026, 1, 31, 0, 0, 0, 0, time.UTC),
	})
	if err != nil {
		t.Fatalf("habit report: %v", err)
	}

	requireEqual(t, "weekday buckets", len(report.Weekdays), 7)
	requireEqual(t, "day buckets", len(report.Days), 31)
	requireEqual(t, "monday", report.Weekdays[0], entity.HabitWeekday{
		Weekday: 0, SpendMinor: 15_000, Entries: 2,
	})
	requireEqual(t, "tuesday", report.Weekdays[1], entity.HabitWeekday{
		Weekday: 1, SpendMinor: 7_000, Entries: 1,
	})
	requireEqual(t, "day five", report.Days[4], entity.HabitDay{
		Day: 5, SpendMinor: 15_000, Entries: 2,
	})
	requireEqual(t, "day six", report.Days[5], entity.HabitDay{
		Day: 6, SpendMinor: 7_000, Entries: 1,
	})

	sources := map[string]entity.HabitSource{}
	for _, source := range report.Sources {
		sources[source.Source] = source
	}

	requireEqual(t, "manual source", sources["manual"], entity.HabitSource{
		Source: "manual", SpendMinor: 10_000, IncomeMinor: 0, Entries: 1,
	})
	requireEqual(t, "recurring source", sources["recurring"], entity.HabitSource{
		Source: "recurring", SpendMinor: 5_000, IncomeMinor: 50_000, Entries: 2,
	})
	requireEqual(t, "average expense", report.AverageExpenseMinor, int64(7_333))
	requireEqual(t, "largest count", len(report.Largest), 3)
	requireEqual(t, "largest amount", report.Largest[0].AmountMinor, int64(10_000))
	requireEqual(t, "largest payee", report.Largest[0].PayeeName, "Alice")
	requireEqual(t, "largest category", report.Largest[0].CategoryName, "Food")
}

func TestFocusMonthsStillReadsOneRef(t *testing.T) {
	fixture := populateWorkspace(t)

	months, err := fixture.store.FocusMonths(t.Context(), fixture.bob.Ref,
		time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
		time.Date(2026, 2, 28, 0, 0, 0, 0, time.UTC))
	if err != nil {
		t.Fatalf("focus months: %v", err)
	}

	if len(months) != 2 {
		t.Fatalf("focus months = %v, want january and february", months)
	}
}

func TestAnalyticsSkipOpeningAndBalanceAdjustmentEntries(t *testing.T) {
	fixture := newWorkspaceFixture(t)
	ctx := t.Context()
	days := []time.Time{
		time.Date(2026, 1, 5, 0, 0, 0, 0, time.UTC),
		time.Date(2026, 1, 6, 0, 0, 0, 0, time.UTC),
		time.Date(2026, 1, 7, 0, 0, 0, 0, time.UTC),
		time.Date(2026, 1, 8, 0, 0, 0, 0, time.UTC),
	}

	// an opening balance sitting on an income account against equity: excluded
	postWorkspaceEntry(t, fixture.store, days[0], fixture.alice.Ref, "adjustment",
		posting(fixture.salary, -50_000), posting(fixture.equity, 50_000))
	// a real expense and a real salary: counted
	postWorkspaceEntry(t, fixture.store, days[2], fixture.alice.Ref, "adjustment",
		posting(fixture.food, 10_000), posting(fixture.cash, -10_000))
	postWorkspaceEntry(t, fixture.store, days[3], fixture.alice.Ref, "manual",
		posting(fixture.cash, 40_000), posting(fixture.salary, -40_000))

	filter := entity.AnalyticsFilter{
		From: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
		To:   time.Date(2026, 1, 31, 0, 0, 0, 0, time.UTC),
	}

	totals, err := fixture.store.MonthlyTotals(ctx, filter)
	if err != nil {
		t.Fatalf("monthly totals: %v", err)
	}

	january := monthTotalsByMonth(totals)["2026-01"]
	requireEqual(t, "january spend", january.SpendMinor, int64(10_000))
	requireEqual(t, "january income", january.IncomeMinor, int64(40_000))

	expense, err := fixture.store.CategoryTotalsByRoot(ctx, filter, "expense")
	if err != nil {
		t.Fatalf("expense categories: %v", err)
	}
	requireEqual(t, "expense category rows", len(expense), 1)
	requireEqual(t, "expense category", expense[0].AmountMinor, int64(10_000))

	income, err := fixture.store.CategoryTotalsByRoot(ctx, filter, "income")
	if err != nil {
		t.Fatalf("income categories: %v", err)
	}
	requireEqual(t, "income category rows", len(income), 1)
	requireEqual(t, "income category", income[0].AmountMinor, int64(-40_000))
}
