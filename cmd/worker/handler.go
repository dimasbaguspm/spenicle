package workercmd

import (
	"context"
	"log/slog"
	"sync"
	"time"

	"github.com/dimasbaguspm/spenicle/cmd/worker/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
)

const databaseSyncEvery = 15 * time.Second

// Serve runs one worker loop until the context is cancelled.
func Serve(ctx context.Context, process *config.Process) {
	runner, err := newRunner(process)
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

// ServeManager runs one worker loop per database and starts a loop when a database appears.
func ServeManager(ctx context.Context, manager *config.Manager) {
	running := map[string]context.CancelFunc{}

	var wait sync.WaitGroup

	start := func(slug string) {
		process, err := manager.Process(ctx, slug)
		if err != nil {
			manager.DefaultProcess().Logger.Warn(ctx, "worker database open failed",
				slog.String("database", slug), slog.Any("error", err))

			return
		}

		//nolint:gosec // G118: cancel is stored in running and called when the context ends or shutdown runs
		childCtx, cancel := context.WithCancel(ctx)
		running[slug] = cancel

		wait.Add(1)

		go func() {
			defer wait.Done()

			Serve(childCtx, process)
		}()
	}

	syncDatabases := func() {
		names, err := manager.List(ctx)
		if err != nil {
			manager.DefaultProcess().Logger.Warn(ctx, "worker database list failed",
				slog.Any("error", err))

			return
		}

		for _, name := range names {
			if _, ok := running[name]; !ok {
				start(name)
			}
		}
	}

	syncDatabases()

	ticker := time.NewTicker(databaseSyncEvery)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			for _, cancel := range running {
				cancel()
			}

			wait.Wait()

			return
		case <-ticker.C:
			syncDatabases()
		}
	}
}
