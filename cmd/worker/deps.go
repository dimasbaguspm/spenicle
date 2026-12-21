package workercmd

import (
	"context"
	"fmt"
	"path/filepath"

	"github.com/dimasbaguspm/spenicle/cmd/worker/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
	"github.com/dimasbaguspm/spenicle/internal/module/export"
	"github.com/dimasbaguspm/spenicle/internal/module/exports"
	googlemod "github.com/dimasbaguspm/spenicle/internal/module/google"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	gmailmail "github.com/dimasbaguspm/spenicle/internal/repository/mailbox/gmail"
	oauthgoogle "github.com/dimasbaguspm/spenicle/internal/repository/oauth/google"
	"github.com/dimasbaguspm/spenicle/internal/repository/push"
)

// newRunner wires the worker's graph: the five things one run does — stage a
// recurring capture, reclaim an artifact, drop an expired draft, render an export,
// poll the mailbox — plus the intake and extraction rails they share.
func newRunner(process *config.Process) (*handlers.Runner, error) {
	store := process.Store

	parts, err := filestore.NewParts(
		filepath.Join(process.Cfg.DataDir, config.DefaultImportDirName))
	if err != nil {
		return nil, fmt.Errorf("import parts: %w", err)
	}

	googleService := googlemod.New(store, process.Sealer,
		oauthgoogle.New(nil, "", "", ""), clock.System{})
	connector := connections.New(store, process.Sealer, googleService, clock.System{})

	rail := config.NewRouter(process.Settings, nil,
		config.DefaultExtractionTimeout, process.Cfg.ArtifactMaxBytes, process.Logger)

	captured := captures.New(store, process.Ledger, process.Sealer, process.Artifacts, store,
		rail, store, clock.System{}, process.Notifications)

	exportJobs := exports.New(store, store, store, process.Exports,
		process.Cfg.ExportRetention, clock.System{})

	runner := handlers.New(
		store, store, captures.NewQueue(store, process.Sealer, clock.System{}, process.Notifications),
		store, store, process.Artifacts, process.Exports, parts,
		process.Cfg.ArtifactRetention,
		exportJobs, exportJobs,
		export.Deps{
			Ledger:        store,
			Exporter:      store,
			CustomQueries: store,
			Rates:         store,
			System:        store,
			Clock:         clock.System{},
			Settings:      process.Settings,
		},
		process.Cfg.ExportStaleAfter,
		process.Cfg.ExportDir,
		clock.Zoned{Loc: process.Location}, process.Location, process.Logger,
	)

	runner.Database = process.Database
	runner.Sifter = captured
	runner.Notifier = notifications.NewDeliverer(
		store, process.Sealer, push.NewClient(process.PushKey, process.Cfg.PushTimeout),
	)
	runner.RateSheet = process.Rates
	runner.Intake = intake.New(store, intakeCaptureAdapter{captured}, store, process.Sealer,
		gmailmail.New(nil, "", connector), process.Cfg.MailRetention, process.Cfg.ArtifactMaxBytes)

	return runner, nil
}

type intakeCaptureAdapter struct{ captures captures.Contract }

func (a intakeCaptureAdapter) Create(
	ctx context.Context,
	in intake.CaptureInput,
) (entity.Capture, bool, error) {
	return a.captures.Create(ctx, captures.CreateInput{
		IdempotencyKey: in.IdempotencyKey,
		Kind:           in.Kind,
		RawText:        in.RawText,
		ArtifactHash:   in.ArtifactHash,
		GroupLabel:     in.GroupLabel,
		ReceivedAt:     in.ReceivedAt,
		Artifact:       in.Artifact,
	})
}
