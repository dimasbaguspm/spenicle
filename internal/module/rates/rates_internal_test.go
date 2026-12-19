package rates

import (
	"context"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type fixedRateClock struct{ at time.Time }

func (c fixedRateClock) Now() time.Time { return c.at }

type fakeRateSource struct{}

func (fakeRateSource) Daily(context.Context) ([]entity.Rate, error) { return nil, nil }

type fakeRateStore struct {
	calls int
	rate  entity.Rate
	found bool
}

func (s *fakeRateStore) SaveRates(context.Context, []entity.Rate) error { return nil }

func (s *fakeRateStore) RateOn(context.Context, string, string, time.Time) (entity.Rate, bool, error) {
	return entity.Rate{}, false, nil
}

func (s *fakeRateStore) RateOnOrBefore(
	context.Context, string, string, time.Time,
) (entity.Rate, bool, error) {
	s.calls++

	return s.rate, s.found, nil
}

func (s *fakeRateStore) ListRates(context.Context) ([]entity.Rate, error) { return nil, nil }

func (s *fakeRateStore) SheetOn(context.Context, time.Time) ([]entity.Rate, error) {
	return nil, nil
}

func (s *fakeRateStore) RateDays(context.Context, int) ([]time.Time, error) { return nil, nil }

func TestRateCachesTheRequestedDay(t *testing.T) {
	clock := fixedRateClock{at: time.Date(2026, 2, 14, 12, 0, 0, 0, time.UTC)}
	store := &fakeRateStore{rate: priorDayRate(), found: true}
	service := New(fakeRateSource{}, store, clock)
	day := time.Date(2026, 2, 14, 0, 0, 0, 0, time.UTC)

	first, found, err := service.Rate(t.Context(), "USD", "IDR", day)
	if err != nil || !found {
		t.Fatalf("first rate: found=%v err=%v", found, err)
	}

	if first.Source != "cached" {
		t.Fatalf("source = %q, want cached for a prior-day rate", first.Source)
	}

	if _, _, err := service.Rate(t.Context(), "USD", "IDR", day); err != nil {
		t.Fatalf("cached rate: %v", err)
	}

	if store.calls != 1 {
		t.Fatalf("store calls = %d, want 1 for a repeated day", store.calls)
	}

	if _, _, err := service.Rate(t.Context(), "USD", "IDR", day.AddDate(0, 0, 1)); err != nil {
		t.Fatalf("next-day rate: %v", err)
	}

	if store.calls != 2 {
		t.Fatalf("store calls = %d, want 2 for a new day", store.calls)
	}
}

func TestClearAndRefreshDropTheRateCache(t *testing.T) {
	clock := fixedRateClock{at: time.Date(2026, 2, 14, 12, 0, 0, 0, time.UTC)}
	store := &fakeRateStore{rate: priorDayRate(), found: true}
	service := New(fakeRateSource{}, store, clock)
	day := time.Date(2026, 2, 14, 0, 0, 0, 0, time.UTC)

	if _, _, err := service.Rate(t.Context(), "USD", "IDR", day); err != nil {
		t.Fatalf("first rate: %v", err)
	}

	service.Clear()

	if _, _, err := service.Rate(t.Context(), "USD", "IDR", day); err != nil {
		t.Fatalf("after clear: %v", err)
	}

	if store.calls != 2 {
		t.Fatalf("store calls = %d, want 2 after clear", store.calls)
	}

	if _, err := service.Refresh(t.Context()); err != nil {
		t.Fatalf("refresh: %v", err)
	}

	if _, _, err := service.Rate(t.Context(), "USD", "IDR", day); err != nil {
		t.Fatalf("after refresh: %v", err)
	}

	if store.calls != 3 {
		t.Fatalf("store calls = %d, want 3 after refresh clear", store.calls)
	}
}

func priorDayRate() entity.Rate {
	return entity.Rate{
		Base: "USD", Quote: "IDR", OnDate: time.Date(2026, 2, 13, 0, 0, 0, 0, time.UTC),
		Rate: "16000", Source: "ecb",
	}
}
