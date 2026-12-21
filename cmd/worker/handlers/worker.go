// Package handlers runs the scheduled half of the product: the recurring rules
// that must land in the review queue with no browser open, the artifact and
// draft retention, and the export jobs.
//
// worker.go is the package's public surface: what a runner needs, what one run
// reports and the heartbeat /api/bootstrap reads. recurring.go implements the run.
package handlers

import (
	"context"
	"log/slog"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/export"
	"github.com/dimasbaguspm/spenicle/internal/module/exports"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/repository"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
)

type Store interface {
	DueRecurring(ctx context.Context, asOf time.Time, limit int) ([]entity.Recurring, error)
	AdvanceRecurring(ctx context.Context, ref string, from, to, postedAt time.Time) (bool, error)
	EndRecurring(ctx context.Context, ref string) error
	FindAccount(ctx context.Context, name, kind string) (entity.Account, bool, error)
	SetSetting(ctx context.Context, key, value string) error
	Setting(ctx context.Context, key string) (string, bool, error)
	RateDays(ctx context.Context, limit int) ([]time.Time, error)
	OptimizeStats(ctx context.Context) error
	IntegrityCheck(ctx context.Context) error
}

// Sifter is the extraction half of the capture queue: what the worker submits to the rail and what
// it asks about again, both by claim, so the http process never waits on a vendor.
type Sifter interface {
	SubmitPending(ctx context.Context, limit int) (captures.ExtractionRun, error)
	PollExtracting(ctx context.Context, limit int) (captures.ExtractionRun, error)
}

type NotificationDeliverer interface {
	Run(ctx context.Context, now time.Time, limit int) (notifications.DeliverySummary, error)
	Prune(ctx context.Context, now time.Time) (int, error)
}

type ArtifactFiles interface {
	Remove(ctx context.Context, sha string) error
	Put(ctx context.Context, artifact extraction.Artifact) (filestore.Record, error)
}

type PartFiles interface {
	Remove(ctx context.Context, key string) error
}

type TimeSource interface{ Now() time.Time }

type Summary struct {
	Queued  int
	Skipped int
	Failed  int
}

type Runner struct {
	rules       repository.Recurring
	store       Store
	queue       captures.Queue
	Intake      intake.Contract
	Sifter      Sifter
	Notifier    NotificationDeliverer
	RateSheet   RateSheet
	artifacts   repository.Artifacts
	imports     repository.Imports
	files       ArtifactFiles
	exportFiles ArtifactFiles
	parts       PartFiles
	retention   time.Duration
	jobs        exports.Contract
	releaser    exports.BlobReleaser
	documents   export.Deps
	staleAfter  time.Duration
	renderDir   string
	clock       TimeSource
	loc         *time.Location
	logger      *logging.Logger
	Database    string
}

func New(
	rules repository.Recurring,
	store Store,
	queue captures.Queue,
	artifacts repository.Artifacts,
	imports repository.Imports,
	files ArtifactFiles,
	exportFiles ArtifactFiles,
	parts PartFiles,
	retention time.Duration,
	jobs exports.Contract,
	releaser exports.BlobReleaser,
	documents export.Deps,
	staleAfter time.Duration,
	renderDir string,
	clock TimeSource,
	loc *time.Location,
	logger *logging.Logger,
) *Runner {
	if logger == nil {
		logger = logging.New(telemetry.ComponentWorker)
	}

	if loc == nil {
		loc = time.UTC
	}

	return &Runner{
		rules: rules, store: store, queue: queue, artifacts: artifacts,
		imports: imports, files: files, exportFiles: exportFiles, parts: parts,
		retention: retention,
		jobs:      jobs, releaser: releaser, documents: documents,
		staleAfter: staleAfter, renderDir: renderDir,
		clock: clock, loc: loc, logger: logger,
	}
}

func (r *Runner) record(ctx context.Context, at time.Time) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Handler.Record")
	defer endSpan()

	value := at.UTC().Format(constant.TimestampLayout)

	if err := r.store.SetSetting(ctx, constant.SettingWorkerLastRunAt, value); err != nil {
		r.logger.Warn(ctx, "worker heartbeat not stored", slog.Any("error", err))

		return
	}

	database := r.Database
	if database == "" {
		database = "default"
	}

	telemetry.RecordWorkerHeartbeat(ctx, database, at)
}

func (r *Runner) optimizeStats(ctx context.Context) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Handler.OptimizeStats")
	defer endSpan()

	if err := r.store.OptimizeStats(ctx); err != nil {
		r.logger.Warn(ctx, "planner statistics not refreshed", slog.Any("error", err))
	}
}

func (r *Runner) zone() *time.Location {
	if r.loc == nil {
		return time.UTC
	}

	return r.loc
}
