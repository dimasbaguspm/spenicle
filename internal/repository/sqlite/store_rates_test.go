package sqlite_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

var (
	rateDay       = time.Date(2026, time.November, 20, 0, 0, 0, 0, time.UTC)
	rateFetchedAt = time.Date(2026, time.November, 20, 15, 30, 0, 0, time.UTC)
)

func usdRate(value string) []entity.Rate {
	return []entity.Rate{{
		Base:      "EUR",
		Quote:     "USD",
		OnDate:    rateDay,
		Rate:      value,
		Source:    constant.FXSourceECB,
		FetchedAt: rateFetchedAt,
	}}
}

func TestRatesRoundTrip(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	ctx := t.Context()

	if err := store.SaveRates(ctx, usdRate("1.1598")); err != nil {
		t.Fatalf("save rates: %v", err)
	}

	saved, found, err := store.RateOn(ctx, "EUR", "USD", rateDay)
	if err != nil {
		t.Fatalf("read rate: %v", err)
	}

	if !found {
		t.Fatal("rate not found after save")
	}

	if saved.Rate != "1.1598" || saved.Source != constant.FXSourceECB {
		t.Fatalf("rate = %+v", saved)
	}

	if !saved.OnDate.Equal(rateDay) || !saved.FetchedAt.Equal(rateFetchedAt) {
		t.Fatalf("timestamps = %s / %s", saved.OnDate, saved.FetchedAt)
	}
}

func TestRatesAreAbsentForAnUnfetchedPair(t *testing.T) {
	t.Parallel()

	store := newStore(t)

	_, found, err := store.RateOn(t.Context(), "EUR", "IDR", rateDay)
	if err != nil {
		t.Fatalf("read rate: %v", err)
	}

	if found {
		t.Fatal("expected no rate before the first fetch")
	}
}

func TestRatesUpsertReplacesTheSameDay(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	ctx := t.Context()

	if err := store.SaveRates(ctx, usdRate("1.1598")); err != nil {
		t.Fatalf("save rates: %v", err)
	}

	if err := store.SaveRates(ctx, usdRate("1.1700")); err != nil {
		t.Fatalf("save rates again: %v", err)
	}

	updated, found, err := store.RateOn(ctx, "EUR", "USD", rateDay)
	if err != nil || !found {
		t.Fatalf("read updated rate: found=%v err=%v", found, err)
	}

	if updated.Rate != "1.1700" {
		t.Fatalf("second save did not replace the first: %q", updated.Rate)
	}
}

func TestSheetOnAnswersEveryPairOfTheNearestEarlierDay(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	ctx := t.Context()

	later := time.Date(2026, time.November, 23, 0, 0, 0, 0, time.UTC)
	if err := store.SaveRates(ctx, []entity.Rate{
		{Base: "EUR", Quote: "IDR", OnDate: rateDay, Rate: "16850.00", Source: constant.FXSourceECB, FetchedAt: rateFetchedAt},
		{Base: "EUR", Quote: "USD", OnDate: rateDay, Rate: "1.1598", Source: constant.FXSourceECB, FetchedAt: rateFetchedAt},
		{Base: "EUR", Quote: "IDR", OnDate: later, Rate: "17000.00", Source: constant.FXSourceECB, FetchedAt: rateFetchedAt},
		{Base: "EUR", Quote: "JPY", OnDate: later, Rate: "170.11", Source: constant.FXSourceECB, FetchedAt: rateFetchedAt},
		{Base: "EUR", Quote: "USD", OnDate: later, Rate: "1.1700", Source: constant.FXSourceECB, FetchedAt: rateFetchedAt},
	}); err != nil {
		t.Fatalf("save rates: %v", err)
	}

	sheet, err := store.SheetOn(ctx, later.AddDate(0, 0, 9))
	if err != nil {
		t.Fatalf("read sheet: %v", err)
	}

	quotes := make([]string, 0, len(sheet))
	for _, rate := range sheet {
		quotes = append(quotes, rate.Quote)

		if !rate.OnDate.Equal(later) {
			t.Fatalf("sheet day = %s, want %s", rate.OnDate, later)
		}
	}

	if len(quotes) != 3 || quotes[0] != "IDR" || quotes[1] != "JPY" || quotes[2] != "USD" {
		t.Fatalf("sheet quotes = %v", quotes)
	}

	earlier, err := store.SheetOn(ctx, rateDay)
	if err != nil {
		t.Fatalf("read earlier sheet: %v", err)
	}

	if len(earlier) != 2 || !earlier[0].OnDate.Equal(rateDay) {
		t.Fatalf("earlier sheet = %+v", earlier)
	}
}

func TestSheetOnIsEmptyBeforeTheOldestDay(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	ctx := t.Context()

	if err := store.SaveRates(ctx, usdRate("1.1598")); err != nil {
		t.Fatalf("save rates: %v", err)
	}

	sheet, err := store.SheetOn(ctx, rateDay.AddDate(0, 0, -1))
	if err != nil {
		t.Fatalf("read sheet: %v", err)
	}

	if len(sheet) != 0 {
		t.Fatalf("expected an empty sheet, got %+v", sheet)
	}
}

func TestRateDaysAnswersTheStoredDaysNewestFirst(t *testing.T) {
	t.Parallel()

	store := newStore(t)
	ctx := t.Context()

	later := time.Date(2026, time.November, 23, 0, 0, 0, 0, time.UTC)
	if err := store.SaveRates(ctx, []entity.Rate{
		{Base: "EUR", Quote: "USD", OnDate: rateDay, Rate: "1.1598", Source: constant.FXSourceECB, FetchedAt: rateFetchedAt},
		{Base: "EUR", Quote: "USD", OnDate: later, Rate: "1.1700", Source: constant.FXSourceECB, FetchedAt: rateFetchedAt},
	}); err != nil {
		t.Fatalf("save rates: %v", err)
	}

	days, err := store.RateDays(ctx, 30)
	if err != nil {
		t.Fatalf("read rate days: %v", err)
	}

	if len(days) != 2 || !days[0].Equal(later) || !days[1].Equal(rateDay) {
		t.Fatalf("rate days = %v", days)
	}

	capped, err := store.RateDays(ctx, 1)
	if err != nil {
		t.Fatalf("read one rate day: %v", err)
	}

	if len(capped) != 1 || !capped[0].Equal(later) {
		t.Fatalf("capped rate days = %v", capped)
	}
}
