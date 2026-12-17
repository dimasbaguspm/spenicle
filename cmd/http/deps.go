package httpcmd

import (
	"context"
	"fmt"
	"path/filepath"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/categorization"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
	"github.com/dimasbaguspm/spenicle/internal/module/exports"
	"github.com/dimasbaguspm/spenicle/internal/module/imports"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	"github.com/dimasbaguspm/spenicle/internal/repository/iconstore"
	gmailmail "github.com/dimasbaguspm/spenicle/internal/repository/mailbox/gmail"
	"github.com/dimasbaguspm/spenicle/internal/repository/oauth/google"
)

// BuildDeps wires the handler graph. Everything that is not the shared process graph
// — the extraction rail, the two filestores the routes read from, and the three
// modules the HTTP side owns — is built here, so a handler never constructs a
// dependency of its own.
func openReadStores(dataDir, iconDir string) (*filestore.Parts, *iconstore.Store, error) {
	parts, err := filestore.NewParts(filepath.Join(dataDir, config.DefaultImportDirName))
	if err != nil {
		return nil, nil, fmt.Errorf("import parts: %w", err)
	}

	icons, err := iconstore.New(iconDir)
	if err != nil {
		return nil, nil, fmt.Errorf("icons: %w", err)
	}

	return parts, icons, nil
}

func BuildDeps(ctx context.Context, process *config.Process) (handlers.Deps, error) {
	extractor, err := config.SelectRail(ctx, process.Cfg, process.Logger)
	if err != nil {
		return handlers.Deps{}, err
	}

	parts, icons, err := openReadStores(process.Cfg.DataDir, process.Cfg.IconDir)
	if err != nil {
		return handlers.Deps{}, err
	}

	store := process.Store

	connector := connections.New(store, store, process.Sealer, google.New(nil, "", "", ""),
		clock.System{})

	captured := captures.New(
		store, process.Ledger, process.Sealer, process.Artifacts, store, extractor, store,
		clock.System{},
	)

	intaker := intake.New(store, captured, store, process.Sealer,
		gmailmail.New(nil, "", connector), process.Cfg.MailRetention, process.Cfg.ArtifactMaxBytes)

	return handlers.Deps{
		Ledger:         process.Ledger,
		Captures:       captured,
		Rates:          process.Rates,
		Accounts:       store,
		Payees:         store,
		Recurring:      store,
		Rules:          store,
		Categorization: categorization.New(store),
		Analytics:      store,
		CustomQueries:  store,
		Artifacts:      store,
		ArtifactFiles:  process.Artifacts,
		ExportFiles:    process.Exports,
		Icons:          icons,
		Exports: exports.New(
			store, store, store, process.Exports, process.Cfg.ExportRetention, clock.System{},
		),
		Settings: process.Settings,
		Auth:     process.Auth,
		Sessions: process.Auth,
		Imports: imports.New(
			store, store, store, store, process.Ledger, process.Artifacts, parts, process.Settings,
			clock.System{},
			imports.Options{
				MaxRows:     process.Cfg.ImportMaxRows,
				CommitChunk: process.Cfg.ImportCommitChunk,
			},
		),
		Health:            store,
		Audit:             store,
		Tokens:            tokens.New(store, process.Sealer, clock.System{}),
		Connections:       connector,
		Intake:            intaker,
		Notifications:     notifications.New(store, process.Sealer, process.PushKey, nil, clock.System{}),
		Sealer:            process.Sealer,
		Timezone:          process.Cfg.Timezone,
		Version:           config.Version,
		StartedAt:         process.StartedAt,
		HealthTimeout:     process.Cfg.HealthTimeout,
		MaxBodyBytes:      process.Cfg.MaxBodyBytes,
		MaxArtifactBytes:  process.Cfg.ArtifactMaxBytes,
		MaxIconBytes:      process.Cfg.IconMaxBytes,
		ImportMaxBytes:    process.Cfg.ImportMaxBytes,
		ExtractionEnabled: process.Cfg.SnapToJSONAPIKey != "",
		Logger:            process.Logger,
	}, nil
}
