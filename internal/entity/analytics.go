package entity

import "time"

type AnalyticsFilter struct {
	From         time.Time
	To           time.Time
	AccountRefs  []string
	CategoryRefs []string
	PayeeRefs    []string
	Sources      []string
}

func (f AnalyticsFilter) InWindow(from, to time.Time) AnalyticsFilter {
	f.From = from
	f.To = to

	return f
}

type MonthTotal struct {
	Month       string
	SpendMinor  int64
	IncomeMinor int64
	NetMinor    int64
}

func (m MonthTotal) Net() int64 { return m.IncomeMinor - m.SpendMinor }

type CategoryMonthTotal struct {
	Month       string
	AmountMinor int64
}

type CategoryMonthlyTotal struct {
	AccountRef  string
	AccountName string
	Months      []CategoryMonthTotal
}

// PayeeTotal is spend that names somebody: the row with an empty ref is the spend that named
// nobody, which is a fact worth showing rather than hiding.
type PayeeTotal struct {
	PayeeRef    string
	PayeeName   string
	AmountMinor int64
}

// AccountFlow is one money account's movement in one window: what went in, what went out, and
// what the two leave behind. Inflow and outflow are magnitudes, so a liability reads the way a
// person says it, and NetMinor keeps the sign the ledger uses.
type AccountFlow struct {
	AccountRef   string
	AccountName  string
	Kind         string
	InflowMinor  int64
	OutflowMinor int64
	NetMinor     int64
}

type LedgerStats struct {
	Entries      int
	BusiestOn    string
	BusiestSpend int64
}

// FocusTotals is one payee or one account read on its own: the months it moved money in, and what
// those months add up to.
type FocusTotals struct {
	Ref    string
	Months []MonthTotal
}

type PayeeInsight struct {
	PayeeRef        string
	PayeeName       string
	SpendMinor      int64
	IncomeMinor     int64
	SpendEntries    int
	IncomeEntries   int
	FirstOccurredOn string
	LastOccurredOn  string
}

type NetWorthPoint struct {
	Month            string
	AssetsMinor      int64
	LiabilitiesMinor int64
	NetWorthMinor    int64
}

type AccountReport struct {
	Flows           []AccountFlow
	NetWorth        []NetWorthPoint
	TransferEntries int
	TransferMinor   int64
}

type HabitWeekday struct {
	Weekday    int
	SpendMinor int64
	Entries    int
}

type HabitDay struct {
	Day        int
	SpendMinor int64
	Entries    int
}

type HabitSource struct {
	Source      string
	SpendMinor  int64
	IncomeMinor int64
	Entries     int
}

type TopExpense struct {
	EntryRef     string
	OccurredOn   string
	PayeeRef     string
	PayeeName    string
	CategoryRef  string
	CategoryName string
	Source       string
	AmountMinor  int64
}

type HabitReport struct {
	Weekdays            []HabitWeekday
	Days                []HabitDay
	Sources             []HabitSource
	Largest             []TopExpense
	AverageExpenseMinor int64
}
