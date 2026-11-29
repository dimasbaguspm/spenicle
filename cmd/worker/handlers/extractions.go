package handlers

import (
	"context"
	"log/slog"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

const extractionBatch = 10

func (r *Runner) runExtractions(ctx context.Context) {
	start := time.Now()

	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Captures.Extract")
	defer endSpan()

	if r.Sifter == nil {
		telemetry.RecordWorkerRun(ctx, telemetry.JobCaptures, telemetry.OutcomeSkipped, 0, time.Since(start))

		return
	}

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

	telemetry.RecordWorkerRun(ctx, telemetry.JobCaptures, telemetry.OutcomeOK,
		int64(submitted.Submitted+polled.Settled), time.Since(start))

	r.logger.Info(ctx, "capture extraction finished",
		slog.Int("submitted", submitted.Submitted),
		slog.Int("settled", polled.Settled),
		slog.Int("failed", submitted.Failed+polled.Failed))
}
