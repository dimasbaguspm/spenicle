package handlers

import (
	"context"
	"log/slog"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/module/rates"
)

// RateSheet is the one call the worker makes on the reference rates: refresh the whole sheet.
type RateSheet interface {
	Refresh(ctx context.Context) (rates.Report, error)
}

// ensureRates keeps the sheet on the newest business day. The ECB publishes on TARGET working
// days, so "today" is the last weekday at or before now: on a Saturday the newest sheet is
// Friday's, and asking again would be asking for a day that cannot exist. One attempt per day is
// stamped in `settings`, so a vendor outage is retried on the next boot rather than on every tick.
func (r *Runner) ensureRates(ctx context.Context, now time.Time) {
	if r.RateSheet == nil {
		return
	}

	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Handler.EnsureRates")
	defer endSpan()

	today := now.In(r.zone()).Format(constant.DateLayout)

	stamped, found, err := r.store.Setting(ctx, constant.SettingRatesCheckedOn)
	if err != nil {
		r.logger.Warn(ctx, "reference rate check skipped", slog.Any("error", err))

		return
	}

	if found && stamped == today {
		return
	}

	days, err := r.store.RateDays(ctx, 1)
	if err != nil {
		r.logger.Warn(ctx, "reference rate days not read", slog.Any("error", err))

		return
	}

	want := businessDay(now.In(r.zone()))

	if len(days) > 0 && !days[0].Before(want) {
		return
	}

	report, err := r.RateSheet.Refresh(ctx)
	if err != nil {
		r.logger.Warn(ctx, "reference rates refresh failed", slog.Any("error", err))
	} else {
		r.logger.Info(ctx, "reference rates refreshed",
			slog.String("on_date", report.OnDate.Format(constant.DateLayout)),
			slog.Int("stored", report.Stored))
	}

	// stamped either way: a vendor that is down is not a reason to retry on every tick
	if err := r.store.SetSetting(ctx, constant.SettingRatesCheckedOn, today); err != nil {
		r.logger.Warn(ctx, "reference rate check not stamped", slog.Any("error", err))
	}
}

// businessDay is the newest day the ECB could have published: Friday, on a weekend.
func businessDay(now time.Time) time.Time {
	day := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())

	switch day.Weekday() {
	case time.Saturday:
		return day.AddDate(0, 0, -1)
	case time.Sunday:
		return day.AddDate(0, 0, -2)
	case time.Monday, time.Tuesday, time.Wednesday, time.Thursday, time.Friday:
		return day
	default:
		return day
	}
}
