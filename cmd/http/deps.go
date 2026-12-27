package httpcmd

import (
	"context"
	"fmt"
	"path/filepath"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/ratelimit"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/assistant"
	"github.com/dimasbaguspm/spenicle/internal/module/budget"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/categorization"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
	"github.com/dimasbaguspm/spenicle/internal/module/exports"
	googlemod "github.com/dimasbaguspm/spenicle/internal/module/google"
	"github.com/dimasbaguspm/spenicle/internal/module/imports"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	"github.com/dimasbaguspm/spenicle/internal/repository/iconstore"
	gmailmail "github.com/dimasbaguspm/spenicle/internal/repository/mailbox/gmail"
	oauthgoogle "github.com/dimasbaguspm/spenicle/internal/repository/oauth/google"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type assistantImportAdapter struct{ imports imports.Contract }

func (a assistantImportAdapter) Get(ctx context.Context, ref string) (entity.ImportBatch, error) {
	return a.imports.Get(ctx, ref)
}

func (a assistantImportAdapter) PatchRow(
	ctx context.Context, ref string, index int64, categoryRef, status string,
) (entity.ImportBatch, error) {
	var update imports.RowUpdate

	if categoryRef != "" {
		update.CategoryRef = &categoryRef
	}

	if status != "" {
		update.Status = &status
	}

	return a.imports.PatchRow(ctx, ref, index, update)
}

func (a assistantImportAdapter) Commit(ctx context.Context, ref string) (entity.ImportBatch, error) {
	return a.imports.Review(ctx, ref, imports.Review{Action: constant.ImportActionCommit})
}

type assistantSuggesterAdapter struct{ categorization categorization.Contract }

func (a assistantSuggesterAdapter) Suggest(
	ctx context.Context, text string,
) (assistant.Suggestion, error) {
	suggestion, err := a.categorization.Resolve(ctx, categorization.SuggestInput{
		Text: text, Kind: constant.AccountKindExpense,
	})
	if err != nil {
		return assistant.Suggestion{}, err
	}

	return assistant.Suggestion{
		AccountRef: suggestion.AccountRef, AccountName: suggestion.AccountName,
	}, nil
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

type sharedDeps struct {
	limiter    *ratelimit.Limiter
	ipResolver *httpx.IPResolver
}

func BuildDeps(
	process *config.Process, databases handlers.DatabaseStore, shared sharedDeps,
) (handlers.Deps, error) {
	rail := config.NewRouter(process.Settings, nil,
		config.DefaultExtractionTimeout, process.Cfg.ArtifactMaxBytes, process.Logger)

	parts, icons, err := openReadStores(process.Cfg.DataDir, process.Cfg.IconDir)
	if err != nil {
		return handlers.Deps{}, err
	}

	store := process.Store

	googleService, connector := buildGoogle(process, store)
	captured := captures.New(
		store, process.Ledger, process.Sealer, process.Artifacts, store, rail, store,
		clock.System{}, process.Notifications,
	)

	intaker := intake.New(store, intakeCaptureAdapter{captured}, store, process.Sealer,
		gmailmail.New(nil, "", connector), process.Cfg.MailRetention, process.Cfg.ArtifactMaxBytes)
	categories := categorization.New(store)
	importsService := buildImports(process, parts)
	assistantService := buildAssistant(process, rail, categories, importsService)

	return handlers.Deps{
		Ledger:         process.Ledger,
		Captures:       captured,
		Rates:          process.Rates,
		Accounts:       store,
		Payees:         store,
		Recurring:      store,
		Rules:          store,
		Categorization: categories,
		Analytics:      store,
		Budgets:        budget.New(store, store, store, process.Settings, clock.System{}, process.Location),
		CustomQueries:  store,
		Artifacts:      store,
		ArtifactFiles:  process.Artifacts,
		ExportFiles:    process.Exports,
		Icons:          icons,
		Exports: exports.New(
			store, store, store, process.Exports, process.Cfg.ExportRetention, clock.System{},
		),
		Settings:         process.Settings,
		Auth:             process.Auth,
		Sessions:         process.Auth,
		Imports:          importsService,
		Health:           store,
		Audit:            store,
		Tokens:           tokens.New(store, process.Sealer, clock.System{}, process.Logger),
		Google:           googleService,
		Connections:      connector,
		Databases:        databases,
		Intake:           intaker,
		Notifications:    process.Notifications,
		Assistant:        assistantService,
		Sealer:           process.Sealer,
		Timezone:         process.Cfg.Timezone,
		Version:          config.Version,
		StartedAt:        process.StartedAt,
		HealthTimeout:    process.Cfg.HealthTimeout,
		MaxBodyBytes:     process.Cfg.MaxBodyBytes,
		MaxArtifactBytes: process.Cfg.ArtifactMaxBytes,
		MaxIconBytes:     process.Cfg.IconMaxBytes,
		ImportMaxBytes:   process.Cfg.ImportMaxBytes,
		PasswordLimiter:  shared.limiter,
		IPResolver:       shared.ipResolver,
		Logger:           process.Logger,
	}, nil
}

func buildAssistant(
	process *config.Process,
	rail *config.Router,
	categories categorization.Contract,
	importsService imports.Contract,
) assistant.Contract {
	return assistant.New(
		process.Store, process.Store, assistantImportAdapter{imports: importsService},
		assistantSuggesterAdapter{categorization: categories}, rail, process.Settings,
		clock.System{},
	)
}

func buildGoogle(
	process *config.Process, store *sqlite.Store,
) (*googlemod.Service, *connections.Service) {
	googleService := googlemod.New(store, process.Sealer, oauthgoogle.New(nil, "", "", ""), clock.System{})

	return googleService, connections.New(store, process.Sealer, googleService, clock.System{})
}

func buildImports(process *config.Process, parts *filestore.Parts) imports.Contract {
	return imports.New(
		process.Store, process.Store, process.Store, process.Store, process.Ledger,
		process.Artifacts, parts, process.Settings, clock.System{},
		imports.Options{
			MaxRows:     process.Cfg.ImportMaxRows,
			CommitChunk: process.Cfg.ImportCommitChunk,
		},
	)
}
