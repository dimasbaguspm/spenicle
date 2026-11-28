package entity

import (
	"math/big"
	"time"
)

type Recurring struct {
	ID               int64
	Ref              string
	PayeeRef         string
	AccountRef       string
	CategoryRef      string
	AmountMinor      int64
	Currency         string
	Cadence          string
	IntervalN        int
	DayOfMonth       int
	BusinessDayShift string
	NextDueOn        time.Time
	EndsOn           *time.Time
	Occurrences      int
	OccurrencesDone  int
	SplitTotalMinor  int64
	Origin           string
	State            string
	LastPostedOn     *time.Time
	CreatedAt        time.Time
}

type PayeeFilter struct {
	Query    string
	Refs     []string
	Archived string
	Cursor   string
	Limit    int
}

type RecurringFilter struct {
	Query   string
	Refs    []string
	State   string
	Cadence string
	Cursor  string
	Limit   int
}

// SplitMinor is the per-occurrence figure of a total: exact division, half away from zero, so the
// occurrences differ from each other by at most one minor unit.
func SplitMinor(total int64, occurrences int) (int64, bool) {
	if total <= 0 || occurrences < 2 {
		return 0, false
	}

	per, err := roundHalfAwayFromZero(new(big.Rat).SetFrac64(total, int64(occurrences)))
	if err != nil || per <= 0 {
		return 0, false
	}

	return per, true
}

// OccurrenceAmount is what the k-th capture costs, counting from 1. Only the last occurrence of a
// split differs: it carries the remainder, so the captures add up to SplitTotalMinor exactly.
func (r Recurring) OccurrenceAmount(k int) int64 {
	if r.SplitTotalMinor <= 0 || r.Occurrences < 2 || k != r.Occurrences {
		return r.AmountMinor
	}

	last := r.SplitTotalMinor - r.AmountMinor*int64(r.Occurrences-1)
	if last <= 0 {
		return r.AmountMinor
	}

	return last
}

// Done reports whether every occurrence the rule was given has already been queued.
func (r Recurring) Done() bool {
	return r.Occurrences > 0 && r.OccurrencesDone >= r.Occurrences
}
