package uat

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"sync"
	"time"

	httpcmd "github.com/dimasbaguspm/spenicle/cmd/http"
	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/budget"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/categorization"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
	"github.com/dimasbaguspm/spenicle/internal/module/export"
	"github.com/dimasbaguspm/spenicle/internal/module/exports"
	googlemod "github.com/dimasbaguspm/spenicle/internal/module/google"
	"github.com/dimasbaguspm/spenicle/internal/module/imports"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/module/settings"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
	oauthgoogle "github.com/dimasbaguspm/spenicle/internal/repository/oauth/google"
	"github.com/dimasbaguspm/spenicle/internal/repository/push"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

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

type faultType string

type bootFoundation struct {
	store  *sqlite.Store
	sealer *seal.AES
	vapid  *push.KeyPair
}

const (
	faultNone   faultType = ""
	faultDown   faultType = "down"
	faultBroken faultType = "broken"
)

// uatUserAgent is the device the harness signs in as, set on every request so the suite never
// depends on Go's default and a snapshot of the session list stays readable.
const uatUserAgent = "spenicle-uat/1.0"

// The owner row carries the same password in almost every scenario, so each distinct one is hashed
// once per process: PBKDF2 at 600k rounds is a cost the suite pays for the sign-in feature, not 260
// times over.
var (
	ownerHashesMu sync.Mutex
	ownerHashes   = map[string]entity.PasswordHash{}
)

func ownerHash(password string) (entity.PasswordHash, error) {
	ownerHashesMu.Lock()
	defer ownerHashesMu.Unlock()

	if hash, cached := ownerHashes[password]; cached {
		return hash, nil
	}

	hash, err := entity.NewPasswordHash(password)
	if err != nil {
		return "", err
	}

	ownerHashes[password] = hash

	return hash, nil
}

type userAgentTransport struct{ next http.RoundTripper }

func (t userAgentTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	if req.Header.Get("User-Agent") == "" {
		req.Header.Set("User-Agent", uatUserAgent)
	}

	return t.next.RoundTrip(req)
}

// openServer starts the API and gives its client a cookie jar: a session is a
// cookie, and a scenario is handed one session rather than repeating the password.
func (w *world) openServer(deps handlers.Deps) {
	w.server = httptest.NewServer(httpcmd.New(deps))

	client := w.server.Client()
	client.Jar, _ = cookiejar.New(nil)
	client.Transport = userAgentTransport{next: client.Transport}
	client.CheckRedirect = func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}
}

// seedUser writes the owner row from the one hash the suite makes, instead of hashing the same
// password again per scenario.
func (w *world) seedUser(ctx context.Context, service *auth.Service) error {
	if w.password == "" {
		return nil
	}

	if _, found, err := service.User(ctx); err != nil || found {
		return err
	}

	hash, err := ownerHash(w.password)
	if err != nil {
		return err
	}

	_, _, err = service.AdoptLegacyPassword(ctx, hash)

	return err
}

// mintSession is the cookie the sign-in route would have handed back. The route has its own
// feature; every other scenario only needs to be the owner, and proving the password with PBKDF2
// is the single slowest thing a scenario does.
func (w *world) mintSession(ctx context.Context) error {
	if w.password == "" || w.auth == nil {
		return nil
	}

	// the sign-in route attributes the session to the owner, and so does this: without it the
	// journal would call the harness's session a system write
	ctx = actor.With(ctx, actor.From{Kind: constant.AuditActorUser})

	_, credential, err := w.auth.Issue(ctx, auth.Device{UserAgent: uatUserAgent})
	if err != nil {
		return fmt.Errorf("mint session: %w", err)
	}

	target, err := url.Parse(w.server.URL)
	if err != nil {
		return fmt.Errorf("server url: %w", err)
	}

	w.server.Client().Jar.SetCookies(target, []*http.Cookie{{
		Name:     auth.CookieName,
		Value:    credential,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	}})

	return nil
}

func (w *world) boot(ctx context.Context) error {
	if w.server != nil {
		return nil
	}

	startedAt := time.Now().UTC()

	if err := w.prepare(); err != nil {
		return err
	}

	foundation, err := w.foundation(ctx)
	if err != nil {
		return err
	}

	store := foundation.store
	sealer := foundation.sealer

	clockSystem := clock.System{}
	limits := config.Defaults()
	limits.ExportDir = filepath.Join(w.dir, config.DefaultExportDirName)
	limits.IconDir = filepath.Join(w.dir, config.DefaultIconDirName)

	if storeErr := w.openFiles(); storeErr != nil {
		_ = store.Close(ctx)

		return storeErr
	}

	artifacts := w.artifacts

	w.location = time.UTC
	w.limits = limits

	settingsService := settings.New(store, sealer, settingsClock{at: w.apiAsOf})

	if settingsErr := w.seedSettings(ctx, settingsService); settingsErr != nil {
		_ = store.Close(ctx)

		return settingsErr
	}

	authService := auth.New(store, sealer, settingsClock{at: w.apiAsOf})
	w.auth = authService

	if userErr := w.seedUser(ctx, authService); userErr != nil {
		_ = store.Close(ctx)

		return userErr
	}

	built, buildErr := w.dependencies(ctx, store, limits, clockSystem)
	if buildErr != nil {
		_ = store.Close(ctx)

		return buildErr
	}

	w.rates = built.cache

	notificationsService := notifications.New(store, sealer, foundation.vapid,
		notifications.DefaultActions(), settingsClock{at: w.apiAsOf})

	ledgerService := ledger.New(store, store, store, settingsService, built.rates,
		clockSystem, notificationsService)

	accounts, err := store.ListAccounts(ctx, entity.AccountFilter{Limit: worldListLimit})
	if err != nil {
		_ = store.Close(ctx)

		return fmt.Errorf("accounts: %w", err)
	}

	w.store = store
	w.ledger = ledgerService
	w.settings = settingsService
	w.sealer = sealer
	w.notifications = notificationsService

	for _, account := range accounts {
		w.accounts[account.Name] = account.Ref
	}

	logger := logging.From(slog.New(w.logs), telemetry.ComponentHTTP)
	rail := config.NewRouter(
		settingsService, w.railEndpoints(), vendorTimeout, limits.ArtifactMaxBytes, logger,
	)
	queue := captures.New(
		store, ledgerService, sealer, artifacts, store, rail, store,
		clockSystem, notificationsService,
	)

	w.exportDeps = export.Deps{
		Ledger:        store,
		Exporter:      store,
		CustomQueries: store,
		Rates:         store,
		System:        store,
		Clock:         clockSystem,
		Settings:      settingsService,
	}

	w.exports = exports.New(
		store, store, store, w.exportFiles, limits.ExportRetention, clockSystem,
	)

	schemaVersion, err := store.SchemaVersion(ctx)
	if err != nil {
		_ = store.Close(ctx)

		return fmt.Errorf("schema version: %w", err)
	}

	event := entity.SystemStarted{
		Service:       "spenicle-http",
		Version:       "uat",
		SchemaVersion: schemaVersion,
		StartedAt:     startedAt.Format(constant.TimestampLayout),
	}

	if err := store.RecordSystemStart(ctx, event); err != nil {
		_ = store.Close(ctx)

		return fmt.Errorf("record system start: %w", err)
	}

	googleService := googlemod.New(store, sealer,
		oauthgoogle.New(nil, "", w.options.GoogleTokenEndpoint,
			w.options.GoogleRevokeEndpoint), clockSystem)

	w.openServer(handlers.Deps{
		Ledger:   ledgerService,
		Captures: queue,
		Intake: intake.New(store, intakeCaptureAdapter{queue}, store, sealer, fakeMailbox{},
			config.DefaultMailRetention, config.DefaultArtifactMaxBytes),
		Notifications: notificationsService,
		Imports: imports.New(
			store, store, store, store, ledgerService, artifacts, w.parts, settingsService,
			clockSystem,
			imports.Options{MaxRows: limits.ImportMaxRows, CommitChunk: w.chunk()},
		),
		Accounts:       store,
		Payees:         store,
		Recurring:      store,
		Rules:          store,
		Categorization: categorization.New(store),
		Analytics:      store,
		Budgets: budget.New(
			store, store, store, settingsService, settingsClock{at: w.apiAsOf}, w.location,
		),
		CustomQueries:    store,
		Exports:          w.exports,
		Artifacts:        store,
		ArtifactFiles:    artifacts,
		ExportFiles:      w.exportFiles,
		Icons:            w.icons,
		Health:           store,
		Audit:            store,
		Tokens:           tokens.New(store, sealer, settingsClock{at: w.apiAsOf}, logger),
		Auth:             authService,
		Sessions:         authService,
		Google:           googleService,
		Connections:      connections.New(store, sealer, googleService, clockSystem),
		Settings:         settingsService,
		Rates:            built.rates,
		Sealer:           sealer,
		Timezone:         w.zone().String(),
		Version:          "uat",
		StartedAt:        startedAt,
		HealthTimeout:    limits.HealthTimeout,
		MaxBodyBytes:     limits.MaxBodyBytes,
		MaxArtifactBytes: limits.ArtifactMaxBytes,
		MaxIconBytes:     limits.IconMaxBytes,
		ImportMaxBytes:   limits.ImportMaxBytes,
		Logger:           logger,
	})

	return w.mintSession(ctx)
}

// signIn gives the scenario a session: the harness holds a cookie jar, so every later
// request is the owner without repeating the password. There is no open mode to lean on.
func (w *world) signIn(ctx context.Context) error {
	if w.password == "" {
		return nil
	}

	body, err := json.Marshal(map[string]string{"password": w.password})
	if err != nil {
		return fmt.Errorf("sign in body: %w", err)
	}

	return w.call(ctx, http.MethodPost, "/api/auth/sign-in", body, nil, nil)
}

func (w *world) foundation(ctx context.Context) (bootFoundation, error) {
	store, err := sqlite.New(ctx, sqlite.Config{Path: w.dbPath})
	if err != nil {
		return bootFoundation{}, fmt.Errorf("open: %w", err)
	}

	err = sqlite.Migrate(ctx, store.DB())
	if err != nil {
		_ = store.Close(ctx)

		return bootFoundation{}, fmt.Errorf("migrate: %w", err)
	}

	sealer, err := seal.New(appSecret)
	if err != nil {
		_ = store.Close(ctx)

		return bootFoundation{}, fmt.Errorf("sealer: %w", err)
	}

	if _, baselineErr := store.EnsureBaseline(ctx, w.baseCurrency, sealer.Fingerprint()); baselineErr != nil {
		_ = store.Close(ctx)

		return bootFoundation{}, fmt.Errorf("bootstrap: %w", baselineErr)
	}

	vapid, err := notifications.EnsureVAPID(ctx, store, sealer)
	if err != nil {
		_ = store.Close(ctx)

		return bootFoundation{}, fmt.Errorf("vapid: %w", err)
	}

	return bootFoundation{store: store, sealer: sealer, vapid: vapid}, nil
}

type settingsClock struct{ at time.Time }

func (c settingsClock) Now() time.Time {
	if c.at.IsZero() {
		return time.Now().UTC()
	}

	return c.at
}

func (w *world) restart(ctx context.Context) error {
	if w.server == nil {
		return errors.New(`no running API: add the step "a running API" first`)
	}

	w.server.Close()
	w.server = nil

	if w.store != nil && !w.dbBroken {
		_ = w.store.Close(ctx)
	}

	w.store = nil
	w.accounts = map[string]string{}

	return w.boot(ctx)
}
