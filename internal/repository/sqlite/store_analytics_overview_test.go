package sqlite_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type overviewFixture struct {
	store  *sqlite.Store
	cash   entity.Account
	food   entity.Account
	salary entity.Account
	payee  entity.Payee
}

func newOverviewFixture(t *testing.T) overviewFixture {
	t.Helper()

	store := newStore(t)

	payee, err := store.CreatePayee(t.Context(), entity.Payee{Name: "Corner shop"})
	if err != nil {
		t.Fatalf("create payee: %v", err)
	}

	return overviewFixture{
		store:  store,
		cash:   createAccountNamed(t, store, "Cash", "asset"),
		food:   createAccountNamed(t, store, "Food", "expense"),
		salary: createAccountNamed(t, store, "Salary", "income"),
		payee:  payee,
	}
}

func (f overviewFixture) post(t *testing.T, on time.Time, amount int64, kind, payeeRef string) entity.Entry {
	t.Helper()

	counter := map[string]entity.Account{"expense": f.food, "income": f.salary}[kind]

	// an expense lands in the expense account and leaves cash; income is the other way round,
	// which is the whole reason a ledger has two sides
	signed := amount
	if kind == "income" {
		signed = -amount
	}

	entry, err := entity.NewEntry(entity.Entry{
		OccurredOn: on,
		Currency:   "IDR",
		PayeeRef:   payeeRef,
		Postings: []entity.Posting{
			{AccountRef: counter.Ref, AmountMinor: signed, BaseAmountMinor: signed},
			{AccountRef: f.cash.Ref, AmountMinor: -signed, BaseAmountMinor: -signed},
		},
	})
	if err != nil {
		t.Fatalf("new entry: %v", err)
	}

	saved, err := f.store.InsertEntry(t.Context(), entry)
	if err != nil {
		t.Fatalf("insert entry: %v", err)
	}

	return saved
}

func TestPayeeTotalsGroupByWhoWasPaid(t *testing.T) {
	fixture := newOverviewFixture(t)
	january := time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC)
	february := time.Date(2026, 2, 3, 0, 0, 0, 0, time.UTC)

	fixture.post(t, january, 10_000, "expense", fixture.payee.Ref)
	fixture.post(t, january, 5_000, "expense", "")
	fixture.post(t, february, 7_000, "expense", fixture.payee.Ref)
	reversed := fixture.post(t, february, 50_000, "expense", fixture.payee.Ref)

	if _, err := fixture.store.ReverseEntry(t.Context(), reversed.Ref, "test", reversed.CreatedAt); err != nil {
		t.Fatalf("reverse entry: %v", err)
	}

	totals, err := fixture.store.PayeeTotals(t.Context(),
		analyticsWindow(
			time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
			time.Date(2026, 2, 28, 0, 0, 0, 0, time.UTC),
		), "expense")
	if err != nil {
		t.Fatalf("payee totals: %v", err)
	}

	if len(totals) != 2 {
		t.Fatalf("payees = %v, want two rows", totals)
	}

	if totals[0].PayeeRef != fixture.payee.Ref || totals[0].AmountMinor != 17_000 {
		t.Fatalf("first payee = %v, want the named one with 17000", totals[0])
	}

	if totals[1].PayeeRef != "" || totals[1].AmountMinor != 5_000 {
		t.Fatalf("second payee = %v, want the unnamed row with 5000", totals[1])
	}
}

func TestPayeeTotalsReadTheIncomeSide(t *testing.T) {
	fixture := newOverviewFixture(t)
	salary := createAccountNamed(t, fixture.store, "Employer", "income")
	on := time.Date(2026, 1, 25, 0, 0, 0, 0, time.UTC)

	entry, err := entity.NewEntry(entity.Entry{
		OccurredOn: on,
		Currency:   "IDR",
		PayeeRef:   fixture.payee.Ref,
		Postings: []entity.Posting{
			{AccountRef: salary.Ref, AmountMinor: -900_000, BaseAmountMinor: -900_000},
			{AccountRef: fixture.cash.Ref, AmountMinor: 900_000, BaseAmountMinor: 900_000},
		},
	})
	if err != nil {
		t.Fatalf("new entry: %v", err)
	}

	if _, err = fixture.store.InsertEntry(t.Context(), entry); err != nil {
		t.Fatalf("insert entry: %v", err)
	}

	from := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	to := time.Date(2026, 1, 31, 0, 0, 0, 0, time.UTC)

	income, err := fixture.store.PayeeTotals(t.Context(), analyticsWindow(from, to), "income")
	if err != nil {
		t.Fatalf("income payee totals: %v", err)
	}

	if len(income) != 1 || income[0].PayeeRef != fixture.payee.Ref || income[0].AmountMinor != -900_000 {
		t.Fatalf("income payees = %v, want the salary with its credit side", income)
	}

	spend, err := fixture.store.PayeeTotals(t.Context(), analyticsWindow(from, to), "expense")
	if err != nil {
		t.Fatalf("expense payee totals: %v", err)
	}

	if len(spend) != 0 {
		t.Fatalf("expense payees = %v, want none", spend)
	}
}

func TestAccountFlowsSplitInFromOut(t *testing.T) {
	fixture := newOverviewFixture(t)
	january := time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC)
	february := time.Date(2026, 2, 5, 0, 0, 0, 0, time.UTC)

	fixture.post(t, january, 10_000, "expense", "")
	fixture.post(t, january, 5_000, "expense", "")
	fixture.post(t, february, 100_000, "income", "")

	flows, err := fixture.store.AccountFlows(t.Context(),
		analyticsWindow(
			time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
			time.Date(2026, 2, 28, 0, 0, 0, 0, time.UTC),
		))
	if err != nil {
		t.Fatalf("account flows: %v", err)
	}

	if len(flows) != 1 {
		t.Fatalf("flows = %v, want the one money account", flows)
	}

	if flows[0].AccountRef != fixture.cash.Ref {
		t.Fatalf("flow account = %q, want cash", flows[0].AccountName)
	}

	if flows[0].InflowMinor != 100_000 || flows[0].OutflowMinor != 15_000 || flows[0].NetMinor != 85_000 {
		t.Fatalf("cash flow = %v, want 100000 in, 15000 out, 85000 net", flows[0])
	}
}

func TestLedgerStatsCountEntriesAndNameTheBusiestDay(t *testing.T) {
	fixture := newOverviewFixture(t)
	first := time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC)
	second := time.Date(2026, 2, 3, 0, 0, 0, 0, time.UTC)

	fixture.post(t, first, 10_000, "expense", "")
	fixture.post(t, first, 5_000, "expense", "")
	fixture.post(t, second, 7_000, "expense", "")
	reversed := fixture.post(t, second, 90_000, "expense", "")

	if _, err := fixture.store.ReverseEntry(t.Context(), reversed.Ref, "test", reversed.CreatedAt); err != nil {
		t.Fatalf("reverse entry: %v", err)
	}

	stats, err := fixture.store.LedgerStats(t.Context(),
		analyticsWindow(
			time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
			time.Date(2026, 2, 28, 0, 0, 0, 0, time.UTC),
		))
	if err != nil {
		t.Fatalf("ledger stats: %v", err)
	}

	if stats.Entries != 3 {
		t.Fatalf("entries = %d, want 3", stats.Entries)
	}

	if stats.BusiestOn != "2026-01-10" || stats.BusiestSpend != 15_000 {
		t.Fatalf("busiest = %q %d, want 2026-01-10 15000", stats.BusiestOn, stats.BusiestSpend)
	}
}

func TestLedgerStatsOnAnEmptyWindow(t *testing.T) {
	fixture := newOverviewFixture(t)

	stats, err := fixture.store.LedgerStats(t.Context(),
		analyticsWindow(
			time.Date(2026, 3, 1, 0, 0, 0, 0, time.UTC),
			time.Date(2026, 3, 31, 0, 0, 0, 0, time.UTC),
		))
	if err != nil {
		t.Fatalf("ledger stats: %v", err)
	}

	if stats.Entries != 0 || stats.BusiestOn != "" || stats.BusiestSpend != 0 {
		t.Fatalf("stats = %v, want the zero value", stats)
	}
}

func TestFocusMonthsHideBothHalvesOfAReversal(t *testing.T) {
	fixture := newOverviewFixture(t)
	january := time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC)
	february := time.Date(2026, 2, 4, 0, 0, 0, 0, time.UTC)

	fixture.post(t, january, 30_000, "expense", fixture.payee.Ref)
	reversed := fixture.post(t, february, 90_000, "expense", fixture.payee.Ref)

	if _, err := fixture.store.ReverseEntry(t.Context(), reversed.Ref, "test", reversed.CreatedAt); err != nil {
		t.Fatalf("reverse entry: %v", err)
	}

	months, err := fixture.store.FocusMonths(t.Context(), fixture.payee.Ref,
		time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
		time.Date(2026, 2, 28, 0, 0, 0, 0, time.UTC))
	if err != nil {
		t.Fatalf("focus months: %v", err)
	}

	if len(months) != 1 || months[0].Month != "2026-01" || months[0].SpendMinor != 30_000 {
		t.Fatalf("months = %v, want only the live january spend of 30000", months)
	}
}
