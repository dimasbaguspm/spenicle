// Package rates keeps the reference rates the ledger converts with: it scrapes the
// source, stores what it read, and answers the rate for one pair on one day.
package rates

import (
	"context"
	"math/big"
	"sort"
	"sync"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository"
)

const (
	sheetDays = 30
	// the sheet is published against one currency, so every other base is a division.
	eurCode     = "EUR"
	crossDigits = 12
)

type Report struct {
	OnDate time.Time
	Source string
	Stored int
}

type Contract interface {
	Refresh(ctx context.Context) (Report, error)
	Rate(ctx context.Context, base, quote string, on time.Time) (entity.Rate, bool, error)
	Sheet(ctx context.Context, on time.Time, base string) (entity.RateSheet, error)
	Supported(ctx context.Context) ([]string, error)
}

type TimeSource interface{ Now() time.Time }

type Service struct {
	source repository.RateSource
	store  repository.RateStore
	clock  TimeSource

	mu    sync.RWMutex
	cache map[string]entity.Rate
}

func New(source repository.RateSource, store repository.RateStore, clock TimeSource) *Service {
	return &Service{
		source: source,
		store:  store,
		clock:  clock,
		cache:  make(map[string]entity.Rate),
	}
}

var _ Contract = (*Service)(nil)

func (s *Service) Refresh(ctx context.Context) (Report, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Rates.Refresh")
	defer endSpan()

	rates, err := s.source.Daily(ctx)
	if err != nil {
		return Report{}, err
	}

	if err := s.store.SaveRates(ctx, rates); err != nil {
		return Report{}, err
	}

	s.remember(s.stored(ctx, rates))

	report := Report{Source: constant.FXSourceECB, Stored: len(rates)}
	if len(rates) > 0 {
		report.OnDate = rates[0].OnDate
	}

	return report, nil
}

func (s *Service) Rate(
	ctx context.Context,
	base, quote string,
	on time.Time,
) (entity.Rate, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Rates.Rate")
	defer endSpan()

	if on.IsZero() {
		on = s.clock.Now()
	}

	if cached, ok := s.cached(base, quote, on); ok {
		return cached, true, nil
	}

	rate, found, err := s.store.RateOnOrBefore(ctx, base, quote, on)
	if err != nil {
		return entity.Rate{}, false, err
	}

	if !found {
		return s.crossed(ctx, base, quote, on)
	}

	if rate.OnDate.Format(constant.DateLayout) != on.Format(constant.DateLayout) {
		rate.Source = constant.FXSourceCached
	}

	s.remember([]entity.Rate{rate})

	return rate, true, nil
}

func (s *Service) Sheet(ctx context.Context, on time.Time, base string) (entity.RateSheet, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Rates.Sheet")
	defer endSpan()

	if on.IsZero() {
		on = s.clock.Now()
	}

	rates, err := s.store.SheetOn(ctx, on)
	if err != nil {
		return entity.RateSheet{}, err
	}

	days, err := s.store.RateDays(ctx, sheetDays)
	if err != nil {
		return entity.RateSheet{}, err
	}

	sheet := entity.RateSheet{Days: days}

	if len(rates) == 0 {
		return sheet, nil
	}

	sheet.OnDate = rates[0].OnDate

	// the instance keeps one base: every row is that base against one quote, never the published
	// EUR leg, and a base the sheet cannot price derives nothing rather than a wrong number
	perBase, ok := eurLeg(rates, base)
	if !ok {
		return sheet, nil
	}

	crossed := make([]entity.Rate, 0, len(rates))

	for _, rate := range rates {
		if rate.Quote == base {
			continue
		}

		value, crossErr := cross(perBase, rate.Rate)
		if crossErr != nil {
			return entity.RateSheet{}, crossErr
		}

		crossed = append(crossed, entity.Rate{
			Ref:       rate.Ref,
			Base:      base,
			Quote:     rate.Quote,
			OnDate:    rate.OnDate,
			Rate:      value,
			Source:    constant.FXSourceCrossed,
			FetchedAt: rate.FetchedAt,
		})
	}

	sheet.Rates = crossed

	return sheet, nil
}

func (s *Service) Supported(ctx context.Context) ([]string, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Rates.Supported")
	defer endSpan()

	rates, err := s.store.SheetOn(ctx, s.clock.Now())
	if err != nil {
		return nil, err
	}

	codes := make([]string, 0, len(rates)+1)
	codes = append(codes, eurCode)

	for _, rate := range rates {
		if rate.Quote != eurCode {
			codes = append(codes, rate.Quote)
		}
	}

	sort.Strings(codes)

	return codes, nil
}

func eurLeg(rates []entity.Rate, code string) (string, bool) {
	if code == eurCode {
		return "1", true
	}

	for _, rate := range rates {
		if rate.Quote == code {
			return rate.Rate, true
		}
	}

	return "", false
}

func cross(perBase, perQuote string) (string, error) {
	base, err := entity.ParseRate(perBase)
	if err != nil {
		return "", err
	}

	quote, err := entity.ParseRate(perQuote)
	if err != nil {
		return "", err
	}

	return new(big.Rat).Quo(quote, base).FloatString(crossDigits), nil
}

func (s *Service) Clear() {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.cache = make(map[string]entity.Rate)
}

func (s *Service) stored(ctx context.Context, rates []entity.Rate) []entity.Rate {
	saved := make([]entity.Rate, 0, len(rates))

	for _, rate := range rates {
		row, found, err := s.store.RateOn(ctx, rate.Base, rate.Quote, rate.OnDate)
		if err != nil || !found {
			saved = append(saved, rate)

			continue
		}

		saved = append(saved, row)
	}

	return saved
}

func (s *Service) remember(rates []entity.Rate) {
	s.mu.Lock()
	defer s.mu.Unlock()

	for _, rate := range rates {
		s.cache[rateKey(rate.Base, rate.Quote, rate.OnDate)] = rate
	}
}

func (s *Service) cached(base, quote string, on time.Time) (entity.Rate, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	rate, ok := s.cache[rateKey(base, quote, on)]

	return rate, ok
}

func rateKey(base, quote string, on time.Time) string {
	return base + "/" + quote + "/" + on.Format(constant.DateLayout)
}

// crossed answers a pair the sheet does not carry by crossing its two EUR legs, which is the same
// arithmetic the sheet route runs: a household that keeps IDR needs `IDR -> USD` as much as it
// needs `EUR -> USD`.
func (s *Service) crossed(
	ctx context.Context,
	base, quote string,
	on time.Time,
) (entity.Rate, bool, error) {
	perBase, ok, err := s.eurLeg(ctx, base, on)
	if err != nil || !ok {
		return entity.Rate{}, false, err
	}

	perQuote, ok, err := s.eurLeg(ctx, quote, on)
	if err != nil || !ok {
		return entity.Rate{}, false, err
	}

	value, err := cross(perBase.Rate, perQuote.Rate)
	if err != nil {
		return entity.Rate{}, false, err
	}

	rate := entity.Rate{
		Base:      base,
		Quote:     quote,
		OnDate:    olderDay(perBase.OnDate, perQuote.OnDate),
		Rate:      value,
		Source:    constant.FXSourceCrossed,
		FetchedAt: perQuote.FetchedAt,
	}

	s.remember([]entity.Rate{rate})

	return rate, true, nil
}

func (s *Service) eurLeg(ctx context.Context, code string, on time.Time) (entity.Rate, bool, error) {
	if code == eurCode {
		return entity.Rate{
			Base:      eurCode,
			Quote:     eurCode,
			OnDate:    on,
			Rate:      "1",
			Source:    constant.FXSourceIdentity,
			FetchedAt: on,
		}, true, nil
	}

	return s.store.RateOnOrBefore(ctx, eurCode, code, on)
}

func olderDay(first, second time.Time) time.Time {
	if first.Before(second) {
		return first
	}

	return second
}
