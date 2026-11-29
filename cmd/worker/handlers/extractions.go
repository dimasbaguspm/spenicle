package handlers

import (
	"context"
	"log/slog"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

const (
	extractionBatch = 10
	// ExtractionEvery is the cadence of the one step a person waits on. Everything else in a worker
	// run is housekeeping nobody watches; a receipt that sits in the queue longer than it takes to
	// type it in by hand is a receipt nobody photographs twice.
	ExtractionEvery = 15 * time.Second
)

// extractTick is the fast pass, on its own cadence beside the hourly run: claim what the http process
// stored, submit it to the rail, and settle what the rail already accepted.
func (r *Runner) extractTick(ctx context.Context) {
	if r.Sifter == nil {
		return
	}

	r.runExtractions(ctx)
}

func (r *Runner) runExtractions(ctx context.Context) {
	start := time.Now()

	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Captures.Extract")
	defer endSpan()

	submitted, err := r.Sifter.SubmitPending(ctx, extractionBatch)
	if err != nil {
		telemetry.RecordWorkerRun(ctx, telemetry.JobCaptures, telemetry.OutcomeFailed, 0, time.Since(start))
		r.logger.Warn(ctx, "capture extraction could not claim", slog.Any("error", err))

		return
	}

	polled, err := r.Sifter.PollExtracting(ctx, extractionBatch)
	if err != nil {
		r.logger.Warn(ctx, "capture extraction could not poll", slog.Any("error", err))
	}

	settled := submitted.Submitted + polled.Settled
	failed := submitted.Failed + polled.Failed

	if settled == 0 && failed == 0 {
		return
	}

	telemetry.RecordWorkerRun(ctx, telemetry.JobCaptures, telemetry.OutcomeOK,
		int64(settled), time.Since(start))

	r.logger.Info(ctx, "capture extraction finished",
		slog.Int("submitted", submitted.Submitted),
		slog.Int("settled", polled.Settled),
		slog.Int("failed", failed))
}
