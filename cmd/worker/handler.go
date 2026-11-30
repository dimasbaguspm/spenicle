package workercmd

import (
	"context"
	"log/slog"

	"github.com/dimasbaguspm/spenicle/cmd/worker/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
)

// Serve runs one worker loop until the context is cancelled.
func Serve(ctx context.Context, process *config.Process) {
	runner, err := newRunner(ctx, process)
	if err != nil {
		process.Logger.Error(ctx, "worker graph", slog.Any("error", err))

		return
	}

	process.Logger.Info(ctx, "recurring worker started",
		slog.Duration("every", process.Cfg.WorkerInterval),
		slog.Duration("extraction_every", handlers.ExtractionEvery),
		slog.Duration("poll_every", handlers.PollEvery),
		slog.Duration("artifact_retention", process.Cfg.ArtifactRetention),
		slog.Duration("export_retention", process.Cfg.ExportRetention),
		slog.String("timezone", process.Location.String()))

	runner.Serve(ctx, process.Cfg.WorkerInterval)
}
