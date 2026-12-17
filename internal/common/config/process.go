package config

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"strings"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/module/rates"
	"github.com/dimasbaguspm/spenicle/internal/module/settings"
	"github.com/dimasbaguspm/spenicle/internal/repository/ecb"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	"github.com/dimasbaguspm/spenicle/internal/repository/push"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type Process struct {
	Cfg           entity.AppConfig
	Logger        *logging.Logger
	Store         *sqlite.Store
	Sealer        seal.Sealer
	Artifacts     *filestore.Store
	Exports       *filestore.Store
	Settings      *settings.Service
	Auth          *auth.Service
	Ledger        *ledger.Service
	Rates         *rates.Service
	PushKey       *push.KeyPair
	Notifications *notifications.Service
	BaseCurrency  string
	Location      *time.Location
	StartedAt     time.Time

	stopTelemetry func(context.Context) error
}

func Start(ctx context.Context, serviceName string) (*Process, error) {
	startedAt := time.Now().UTC()

	if strings.TrimSpace(serviceName) == "" {
		return nil, errors.New("service name is required")
	}

	cfg, err := Load(ctx)
	if err != nil {
		return nil, err
	}

	cfg.ServiceName = serviceName

	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})))

	stopTelemetry, err := telemetry.Setup(ctx, telemetry.Config{
		ServiceName: cfg.ServiceName,
		Version:     Version,
		Endpoint:    cfg.OTLPEndpoint,
	})
	if err != nil {
		return nil, fmt.Errorf("telemetry: %w", err)
	}

	// after Setup, so the logger knows whether a collector is there to fan out to
	logger := logging.New(telemetry.CurrentComponent())

	process, err := boot(ctx, cfg, logger)
	if err != nil {
		flushTelemetry(ctx, logger, cfg.TelemetryShutdownTimeout, stopTelemetry)

		return nil, err
	}

	process.StartedAt = startedAt
	process.stopTelemetry = stopTelemetry

	if err := process.recordStart(ctx, serviceName); err != nil {
		process.Close(ctx)

		return nil, err
	}

	return process, nil
}

func (p *Process) Close(ctx context.Context) {
	if err := p.Store.Close(ctx); err != nil {
		p.Logger.Error(ctx, "close database", slog.Any("error", err))
	}

	flushTelemetry(ctx, p.Logger, p.Cfg.TelemetryShutdownTimeout, p.stopTelemetry)
}

func (p *Process) recordStart(ctx context.Context, service string) error {
	schemaVersion, err := p.Store.SchemaVersion(ctx)
	if err != nil {
		return fmt.Errorf("schema version: %w", err)
	}

	event := entity.SystemStarted{
		Service:       service,
		Version:       Version,
		SchemaVersion: schemaVersion,
		StartedAt:     p.StartedAt.Format(constant.TimestampLayout),
	}

	if err := p.Store.RecordSystemStart(ctx, event); err != nil {
		return fmt.Errorf("record system start: %w", err)
	}

	return nil
}

// ensureOwner writes the owner row the first time this process boots. The password it
// generates is printed exactly once and nowhere else: it is what the operator signs in
// with to reach the onboarding wizard, which replaces it. There is no open window before
// it, so a reachable instance is never authenticated by default.
func ensureOwner(
	ctx context.Context,
	store *sqlite.Store,
	sealer seal.Sealer,
	logger *logging.Logger,
) error {
	service := auth.New(store, sealer, clock.System{})

	_, found, err := service.User(ctx)
	if err != nil {
		return fmt.Errorf("owner: %w", err)
	}

	if found {
		return nil
	}

	generated, err := generatedPassword()
	if err != nil {
		return err
	}

	user, _, err := service.EnsureUser(ctx, generated)
	if err != nil {
		return fmt.Errorf("generate the first password: %w", err)
	}

	logger.Warn(ctx, "this instance has no owner yet: sign in with the generated password "+
		"and replace it in the onboarding wizard",
		slog.String("owner_ref", user.Ref),
		slog.String("password", generated))

	return nil
}

// generatedPassword reads from the OS entropy pool and spells the bytes in a base32
// alphabet without look-alikes, so the one line an operator copies cannot be mistyped.
func generatedPassword() (string, error) {
	const (
		secretBytes = 20
		alphabet    = "abcdefghjkmnpqrstuvwxyz23456789"
		uppercase   = "ABCDEFGHJKLMNPQRSTUVWXYZ"
		symbols     = "!#%*+-?"
	)

	buf := make([]byte, secretBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("first password entropy: %w", err)
	}

	out := make([]byte, secretBytes)

	for index, value := range buf {
		out[index] = alphabet[int(value)%len(alphabet)]
	}

	// the printed password is a credential like any other, so it carries an upper case letter
	// and a symbol too: a first boot that could not be replaced by the wizard's own rule would be
	// a password the instance itself refuses
	out[0] = uppercase[int(buf[0])%len(uppercase)]
	out[1] = symbols[int(buf[1])%len(symbols)]

	return string(out), nil
}

func boot(ctx context.Context, cfg entity.AppConfig, logger *logging.Logger) (*Process, error) {
	store, err := openStore(ctx, cfg)
	if err != nil {
		return nil, err
	}

	warnOnIntegrity(ctx, store, logger)

	sealer, err := seal.New(cfg.AppSecret)
	if err != nil {
		_ = store.Close(ctx)
		return nil, fmt.Errorf("sealer: %w", err)
	}

	settingsService, appSettings, baseCurrency, err := prepare(ctx, cfg, store, sealer)
	if err != nil {
		_ = store.Close(ctx)
		return nil, err
	}

	if ownerErr := ensureOwner(ctx, store, sealer, logger); ownerErr != nil {
		_ = store.Close(ctx)
		return nil, ownerErr
	}

	location, err := time.LoadLocation(appSettings.Timezone)
	if err != nil {
		_ = store.Close(ctx)
		return nil, fmt.Errorf("timezone %q: %w", appSettings.Timezone, err)
	}

	cfg.Timezone = appSettings.Timezone

	artifacts, exportFiles, storeErr := openStores(cfg)
	if storeErr != nil {
		_ = store.Close(ctx)
		return nil, storeErr
	}

	ratesService, err := ratesFor(ctx, cfg, store, logger)
	if err != nil {
		_ = store.Close(ctx)
		return nil, err
	}

	vapid, notificationService, ledgerService, err := buildServices(
		ctx, store, sealer, settingsService, ratesService,
	)
	if err != nil {
		_ = store.Close(ctx)
		return nil, err
	}

	authService := auth.New(store, sealer, clock.System{})

	return &Process{
		Cfg:           cfg,
		Logger:        logger,
		Store:         store,
		Sealer:        sealer,
		Artifacts:     artifacts,
		Exports:       exportFiles,
		Settings:      settingsService,
		Auth:          authService,
		Ledger:        ledgerService,
		Rates:         ratesService,
		PushKey:       vapid,
		Notifications: notificationService,
		BaseCurrency:  baseCurrency,
		Location:      location,
	}, nil
}

func buildServices(
	ctx context.Context,
	store *sqlite.Store,
	sealer seal.Sealer,
	settingsService *settings.Service,
	ratesService *rates.Service,
) (*push.KeyPair, *notifications.Service, *ledger.Service, error) {
	vapid, err := vapidKey(ctx, store, sealer)
	if err != nil {
		return nil, nil, nil, err
	}

	notificationService := notifications.New(store, sealer, vapid,
		notifications.DefaultActions(), clock.System{})
	ledgerService := ledger.New(store, store, store, settingsService, ratesService,
		clock.System{}, notificationService)

	return vapid, notificationService, ledgerService, nil
}

func openStores(cfg entity.AppConfig) (*filestore.Store, *filestore.Store, error) {
	artifacts, err := filestore.New(cfg.ArtifactDir, []byte(cfg.AppSecret))
	if err != nil {
		return nil, nil, fmt.Errorf("filestore: %w", err)
	}

	exportFiles, err := filestore.New(cfg.ExportDir, []byte(cfg.AppSecret))
	if err != nil {
		return nil, nil, fmt.Errorf("export filestore: %w", err)
	}

	return artifacts, exportFiles, nil
}

func openStore(ctx context.Context, cfg entity.AppConfig) (*sqlite.Store, error) {
	store, err := sqlite.New(ctx, sqlite.Config{
		Path:         cfg.DBPath,
		MaxOpenConns: cfg.DBMaxOpenConns,
		MaxIdleConns: cfg.DBMaxIdleConns,
	})
	if err != nil {
		return nil, err
	}

	if migrateErr := sqlite.Migrate(ctx, store.DB()); migrateErr != nil {
		_ = store.Close(ctx)
		return nil, fmt.Errorf("migrate: %w", migrateErr)
	}

	return store, nil
}

func prepare(
	ctx context.Context,
	cfg entity.AppConfig,
	store *sqlite.Store,
	sealer seal.Sealer,
) (*settings.Service, entity.Settings, string, error) {
	service := settings.New(store, sealer, clock.System{})

	// A fresh instance boots open: the password does not exist until the first setup
	// completes, which is what makes `GET /api/bootstrap` the only thing a client needs
	// to know whether to show the setup screen or the sign-in screen.
	if _, _, err := service.EnsureInitial(ctx, cfg.Timezone); err != nil {
		return nil, entity.Settings{}, "", fmt.Errorf("settings: %w", err)
	}

	appSettings, err := service.EnsureTimezone(ctx, cfg.Timezone)
	if err != nil {
		return nil, entity.Settings{}, "", fmt.Errorf("config: %w", err)
	}

	baseCurrency, err := store.EnsureBaseline(ctx, appSettings.BaseCurrency, sealer.Fingerprint())
	if err != nil {
		return nil, entity.Settings{}, "", fmt.Errorf("baseline: %w", err)
	}

	// an instance claimed by an older build keeps its password: the hash moves out of
	// the sealed settings row into the owner row before anything serves a request
	legacy, found, err := service.MigratePassword(ctx)
	if err != nil {
		return nil, entity.Settings{}, "", fmt.Errorf("migrate password: %w", err)
	}

	if found {
		if _, _, adoptErr := auth.New(store, sealer, clock.System{}).
			AdoptLegacyPassword(ctx, legacy); adoptErr != nil {
			return nil, entity.Settings{}, "", fmt.Errorf("adopt password: %w", adoptErr)
		}
	}

	return service, appSettings, baseCurrency, nil
}

func ratesFor(
	ctx context.Context,
	cfg entity.AppConfig,
	store *sqlite.Store,
	logger *logging.Logger,
) (*rates.Service, error) {
	source, err := ecb.New(cfg.ECBEndpoint, cfg.ECBTimeout, clock.System{})
	if err != nil {
		return nil, fmt.Errorf("ecb rates: %w", err)
	}

	service := rates.New(source, store, clock.System{})
	warmRates(ctx, service, logger)

	return service, nil
}

func warmRates(ctx context.Context, service *rates.Service, logger *logging.Logger) {
	report, err := service.Refresh(ctx)
	if err != nil {
		logger.Warn(ctx, "reference rates refresh failed; serving stored rates",
			slog.Any("error", err))

		return
	}

	logger.Info(ctx, "reference rates cached", slog.Int("stored", report.Stored))
}

func flushTelemetry(
	ctx context.Context,
	logger *logging.Logger,
	timeout time.Duration,
	shutdown func(context.Context) error,
) {
	if shutdown == nil {
		return
	}

	shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), timeout)
	defer cancel()

	if err := shutdown(shutdownCtx); err != nil {
		logger.Error(shutdownCtx, "telemetry shutdown", slog.Any("error", err))
	}
}

func vapidKey(
	ctx context.Context,
	store *sqlite.Store,
	sealer seal.Sealer,
) (*push.KeyPair, error) {
	vapid, err := notifications.EnsureVAPID(ctx, store, sealer)
	if err != nil {
		return nil, fmt.Errorf("vapid key: %w", err)
	}

	return vapid, nil
}

func warnOnIntegrity(ctx context.Context, store *sqlite.Store, logger *logging.Logger) {
	if err := store.IntegrityCheck(ctx); err != nil {
		logger.Warn(ctx, "database integrity check failed", slog.Any("error", err))
	}
}
