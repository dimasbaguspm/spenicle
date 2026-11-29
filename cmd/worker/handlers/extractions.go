package handlers

import (
	"context"
	"log/slog"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
)

const (
	extractionBatch = 10
	// ExtractionEvery is how often the queue is checked for work. A photo someone just shared is a
	// person waiting, and the check is two indexed reads: five seconds of that costs less than the
	// HTTP request that stored the file.
	ExtractionEvery = 5 * time.Second
	// PollEvery is how often a capture the rail already accepted is asked again. The vendor's rate
	// limit is the scarce thing here, not our query, and a draft that lands fifteen seconds later
	// changes nothing for the person reviewing it.
	PollEvery = 20 * time.Second
)

// submitTick claims what the http process stored and hands it to the rail.
func (r *Runner) submitTick(ctx context.Context) {
	if r.Sifter == nil {
		return
	}

	r.runPass(ctx, "Worker.Captures.Submit", "capture submitted to the rail", "submitted",
		r.Sifter.SubmitPending, func(run captures.ExtractionRun) int { return run.Submitted })
}

// pollTick settles the captures the rail already accepted.
func (r *Runner) pollTick(ctx context.Context) {
	if r.Sifter == nil {
		return
	}

	r.runPass(ctx, "Worker.Captures.Poll", "capture settled by the rail", "settled",
		r.Sifter.PollExtracting, func(run captures.ExtractionRun) int { return run.Settled })
}

func (r *Runner) runPass(
	ctx context.Context,
	span, message, field string,
	claim func(context.Context, int) (captures.ExtractionRun, error),
	done func(captures.ExtractionRun) int,
) {
	start := time.Now()

	ctx, endSpan := telemetry.StartSpan(ctx, span)
	defer endSpan()

	run, err := claim(ctx, extractionBatch)
	if err != nil {
		telemetry.RecordWorkerRun(ctx, telemetry.JobCaptures, telemetry.OutcomeFailed, 0, time.Since(start))
		r.logger.Warn(ctx, "capture extraction pass failed",
			slog.String("pass", span), slog.Any("error", err))

		return
	}

	if done(run) == 0 && run.Failed == 0 {
		return
	}

	telemetry.RecordWorkerRun(ctx, telemetry.JobCaptures, telemetry.OutcomeOK,
		int64(done(run)), time.Since(start))

	r.logger.Info(ctx, message,
		slog.Int(field, done(run)),
		slog.Int("failed", run.Failed))
}
