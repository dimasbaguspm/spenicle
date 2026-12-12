package handlers

import (
	"context"
	"errors"
	"log/slog"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
)

// IntakeEvery is how often the mailbox is asked what is new, apart from the hourly tick.
// The watchlist is one listing call and only unseen handles are read, so the cadence is
// what makes a mail fresh: the provider's own `after:` is date-granular, not a window.
const IntakeEvery = 15 * time.Minute

// runIntake polls the mailbox when one is configured. A mailbox that is off, or that
// the provider refuses, must never stall the rest of the tick: the failure is logged and
// the run carries on.
func (r *Runner) runIntake(ctx context.Context, now time.Time) {
	if r.Intake == nil {
		return
	}

	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Intake.Poll")
	defer endSpan()

	start := time.Now()

	result, err := r.Intake.Poll(ctx, now)
	if errors.Is(err, intake.ErrNotConfigured) {
		return
	}

	outcome := telemetry.OutcomeOK
	if err != nil {
		outcome = telemetry.OutcomeFailed
	}

	telemetry.RecordWorkerRun(ctx, telemetry.JobMail, outcome,
		int64(result.Indexed+result.Unchanged), time.Since(start))

	if err != nil {
		r.logger.Warn(ctx, "intake poll failed", slog.Any("error", err))

		return
	}

	if result.Indexed+result.Unchanged == 0 {
		return
	}

	r.logger.Info(ctx, "intake poll finished",
		slog.Int("indexed", result.Indexed),
		slog.Int("captured", result.Captured),
		slog.Int("skipped", result.Skipped),
		slog.Int("failed", result.Failed),
		slog.Int("unchanged", result.Unchanged),
	)
}

// sweepMail drops the words of mail past its retention window and keeps the row, so a
// listing still proves what arrived and which capture it became.
func (r *Runner) sweepMail(ctx context.Context, now time.Time) {
	if r.Intake == nil {
		return
	}

	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Intake.Sweep")
	defer endSpan()

	purged, err := r.Intake.Sweep(ctx, now)
	if err != nil {
		r.logger.Warn(ctx, "mail retention failed", slog.Any("error", err))

		return
	}

	if purged > 0 {
		r.logger.Info(ctx, "mail bodies purged", slog.Int("purged", purged))
	}
}
