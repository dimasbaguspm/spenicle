package httpcmd

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"path/filepath"
	"strings"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/access"
	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/categorization"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
	"github.com/dimasbaguspm/spenicle/internal/module/exports"
	"github.com/dimasbaguspm/spenicle/internal/module/imports"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
	"github.com/dimasbaguspm/spenicle/internal/module/settings"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	gmailmail "github.com/dimasbaguspm/spenicle/internal/repository/mailbox/gmail"
	"github.com/dimasbaguspm/spenicle/internal/repository/oauth/google"
	webui "github.com/dimasbaguspm/spenicle/web"
)

type server struct {
	api      *handlers.Server
	settings settings.Contract
	tokens   tokens.Contract
	auth     auth.Owner
	sessions auth.Sessions
	logger   *logging.Logger
	web      *webAssets
}

func Handler(ctx context.Context, process *config.Process) (http.Handler, error) {
	deps, err := buildDeps(ctx, process)
	if err != nil {
		return nil, err
	}

	return New(deps), nil
}

func New(deps handlers.Deps) http.Handler {
	if deps.Logger == nil {
		deps.Logger = logging.New(telemetry.ComponentHTTP)
	}

	instance := &server{
		api:      handlers.New(deps),
		settings: deps.Settings,
		tokens:   deps.Tokens,
		auth:     deps.Auth,
		sessions: deps.Sessions,
		logger:   deps.Logger,
	}

	if files, ok := webui.Assets(); ok {
		instance.web = newWebAssets(files)
	}

	groups := instance.routes()

	return httpx.Chain(
		instance.authenticate(groups),
		httpx.Recover(deps.Logger),
		httpx.Observe(routeOf(groups.public.mux, groups.root.mux, groups.scoped.mux)),
		httpx.Log(deps.Logger),
		httpx.CORS(),
	)
}

func routeOf(muxes ...*http.ServeMux) func(*http.Request) string {
	return func(r *http.Request) string {
		for _, mux := range muxes {
			if _, pattern := mux.Handler(r); pattern != "" {
				return pattern
			}
		}

		return notFoundPattern
	}
}

func patternOf(mux *http.ServeMux, r *http.Request) string {
	_, pattern := mux.Handler(r)

	return pattern
}

const (
	notFoundPattern  = "/*"
	routeGroupPublic = "public"
	routeGroupRoot   = "root"
	routeGroupScoped = "scoped"
)

// routeGroup is one surface of the API and the scope book it collects while the
// routes register: a token reads its allow-list from the group it was mounted in,
// so a route and the scope it needs are declared on the same line.
type routeGroup struct {
	name   string
	mux    *http.ServeMux
	scopes map[string]string
	routes []Route
}

type routeGroups struct {
	public routeGroup
	root   routeGroup
	scoped routeGroup
}

// Route is one pattern the handler serves, with the group it is mounted in and the
// scope a token needs to reach it. The OpenAPI generator reads it so a published
// path and the scope it demands can only come from here.
type Route struct {
	Method string
	Path   string
	Scope  string
	Group  string
}

func newGroup(name string) routeGroup {
	return routeGroup{name: name, mux: http.NewServeMux(), scopes: make(map[string]string)}
}

// route mounts one pattern with the scope a token needs; an empty scope means the
// root credential only, which is what the public and root groups use.
func (g *routeGroup) route(scope, pattern string, handler http.HandlerFunc) {
	g.mux.HandleFunc(pattern, handler)

	if scope != "" {
		g.scopes[pattern] = scope
	}

	method, path, _ := strings.Cut(pattern, " ")
	g.routes = append(g.routes, Route{Method: method, Path: path, Scope: scope, Group: g.name})
}

func Routes() []Route {
	groups := (&server{}).routes()

	routes := make([]Route, 0, len(groups.public.routes)+len(groups.root.routes)+len(groups.scoped.routes))
	routes = append(routes, groups.public.routes...)
	routes = append(routes, groups.root.routes...)
	routes = append(routes, groups.scoped.routes...)

	return routes
}

// analyticsRoutes are the five analytics patterns: one read scope for the two reports and the
// brief, one write scope for the saved query that can be created or renamed.
func (s *server) analyticsRoutes(group *routeGroup) {
	group.route(constant.ScopeAnalyticsRead, "GET /api/analytics/months", s.api.MonthlyAnalytics)
	group.route(constant.ScopeAnalyticsRead, "GET /api/analytics/categories", s.api.CategoryAnalytics)
	group.route(constant.ScopeAnalyticsRead, "GET /api/analytics/overview", s.api.OverviewAnalytics)
	group.route(constant.ScopeAnalyticsRead, "GET /api/analytics/focus", s.api.FocusAnalytics)
	group.route(constant.ScopeAnalyticsWrite, "POST /api/analytics/custom", s.api.CreateCustomQuery)
	group.route(constant.ScopeAnalyticsWrite,
		"PATCH /api/analytics/custom/{ref}", s.api.PatchCustomQuery)
	group.route(constant.ScopeAnalyticsRead, "GET /api/analytics/custom/{ref}", s.api.RunCustomQuery)
}

// routes declares each route exactly once, next to the scope it asks for.
func (s *server) routes() routeGroups {
	groups := routeGroups{
		public: newGroup(routeGroupPublic),
		root:   newGroup(routeGroupRoot),
		scoped: newGroup(routeGroupScoped),
	}

	// open to everyone
	groups.public.route("", "GET /healthz", s.api.Health)
	groups.public.route("", "GET /api/bootstrap", s.api.Bootstrap)
	groups.public.route("", "GET /api/connections/google/callback", s.api.CompleteConnection)

	// root credential only
	s.authRoutes(&groups.public)
	s.credentialRoutes(&groups.root)

	// any credential carrying the scope
	groups.scoped.route(constant.ScopeSettingsRead, "GET /api/settings", s.api.GetSettings)
	groups.scoped.route(constant.ScopeSettingsRead, "GET /api/meta", s.api.GetMeta)

	s.analyticsRoutes(&groups.scoped)
	groups.scoped.route(constant.ScopeDashboardRead, "GET /api/dashboard", s.api.GetDashboard)
	groups.scoped.route(constant.ScopeCategorizationRead,
		"GET /api/categorization/rules", s.api.ListCategorizationRules)
	groups.scoped.route(constant.ScopeCategorizationWrite,
		"POST /api/categorization/rules", s.api.CreateCategorizationRule)
	groups.scoped.route(constant.ScopeCategorizationWrite,
		"PATCH /api/categorization/rules/{ref}", s.api.PatchCategorizationRule)
	groups.scoped.route(constant.ScopeCategorizationRead,
		"GET /api/categorization/suggest", s.api.SuggestCategory)

	groups.scoped.route(constant.ScopeAccountsRead, "GET /api/accounts", s.api.ListAccounts)
	groups.scoped.route(constant.ScopeAccountsWrite, "POST /api/accounts", s.api.CreateAccount)
	groups.scoped.route(constant.ScopeAccountsWrite, "PATCH /api/accounts/{ref}", s.api.PatchAccount)
	groups.scoped.route(constant.ScopeAccountsWrite, "POST /api/accounts/merge", s.api.MergeAccounts)
	groups.scoped.route(constant.ScopePayeesRead, "GET /api/payees", s.api.ListPayees)
	groups.scoped.route(constant.ScopePayeesWrite, "POST /api/payees", s.api.CreatePayee)
	groups.scoped.route(constant.ScopePayeesWrite, "PATCH /api/payees/{ref}", s.api.PatchPayee)
	groups.scoped.route(constant.ScopePayeesWrite, "POST /api/payees/merge", s.api.MergePayees)
	groups.scoped.route(constant.ScopeRecurringRead, "GET /api/recurring", s.api.ListRecurring)
	groups.scoped.route(constant.ScopeRecurringWrite, "POST /api/recurring", s.api.CreateRecurring)
	groups.scoped.route(constant.ScopeRecurringWrite, "PATCH /api/recurring/{ref}", s.api.PatchRecurring)

	groups.scoped.route(constant.ScopeEntriesRead, "GET /api/entries", s.api.ListEntries)
	groups.scoped.route(constant.ScopeEntriesRead, "GET /api/entries/{ref}", s.api.GetEntry)
	groups.scoped.route(constant.ScopeEntriesWrite, "POST /api/entries", s.api.PostEntry)
	groups.scoped.route(constant.ScopeEntriesWrite, "POST /api/entries/reconcile", s.api.ReconcileEntries)
	groups.scoped.route(constant.ScopeEntriesWrite, "PATCH /api/entries/{ref}", s.api.PatchEntry)

	groups.scoped.route(constant.ScopeCapturesRead, "GET /api/captures", s.api.ListCaptures)
	groups.scoped.route(constant.ScopeCapturesWrite, "POST /api/captures", s.api.CreateCapture)
	groups.scoped.route(constant.ScopeCapturesWrite, "PATCH /api/captures/{ref}", s.api.PatchCapture)
	groups.scoped.route(constant.ScopeCapturesRead,
		"GET /api/captures/{ref}/artifact", s.api.GetCaptureArtifact)

	groups.scoped.route(constant.ScopeImportsRead, "GET /api/imports", s.api.ListImports)
	groups.scoped.route(constant.ScopeImportsWrite, "POST /api/imports", s.api.CreateImport)
	groups.scoped.route(constant.ScopeImportsRead, "GET /api/imports/{ref}", s.api.GetImport)
	groups.scoped.route(constant.ScopeImportsWrite, "PATCH /api/imports/{ref}", s.api.PatchImport)
	groups.scoped.route(constant.ScopeImportsRead, "GET /api/imports/{ref}/events", s.api.ListImportEvents)
	groups.scoped.route(constant.ScopeImportsWrite,
		"PATCH /api/imports/{ref}/rows/{index}", s.api.PatchImportRow)

	groups.scoped.route(constant.ScopeExportsRead, "GET /api/exports", s.api.ListExports)
	groups.scoped.route(constant.ScopeExportsWrite, "POST /api/exports", s.api.CreateExport)
	groups.scoped.route(constant.ScopeExportsRead, "GET /api/exports/{ref}", s.api.GetExport)
	groups.scoped.route(constant.ScopeExportsRead, "GET /api/exports/{ref}/events", s.api.ListExportEvents)
	groups.scoped.route(constant.ScopeExportsRead, "GET /api/exports/{ref}/download", s.api.DownloadExport)

	groups.scoped.route(constant.ScopeRatesRead, "GET /api/rates", s.api.GetRate)
	groups.scoped.route(constant.ScopeRatesRead, "GET /api/rates/sheet", s.api.GetRateSheet)
	groups.scoped.route(constant.ScopeAuditRead, "GET /api/audit", s.api.ListAudit)

	return groups
}

// authRoutes mount the two public halves of signing in: the exchange that mints a
// session, and the sign-out that clears it. Sign-out is public so a client holding a
// stale cookie can always clear it.
func (s *server) authRoutes(public *routeGroup) {
	public.route("", "POST /api/auth/sign-in", s.api.SignIn)
	public.route("", "POST /api/auth/sign-out", s.api.SignOut)
}

// credentialRoutes mount the surface only the root credential may reach, so no token can
// ever mint a second credential of any kind.
func (s *server) credentialRoutes(group *routeGroup) {
	group.route("", "POST /api/setup", s.api.Setup)
	group.route("", "POST /api/password", s.api.ChangePassword)
	group.route("", "PATCH /api/settings", s.api.PatchSettings)
	group.route("", "GET /api/tokens", s.api.ListTokens)
	group.route("", "POST /api/tokens", s.api.CreateToken)
	group.route("", "POST /api/tokens/{ref}/revoke", s.api.RevokeToken)
	group.route("", "GET /api/sessions", s.api.ListSessions)
	group.route("", "POST /api/sessions/{ref}/revoke", s.api.RevokeSession)
	group.route("", "GET /api/connections", s.api.GetConnection)
	group.route("", "POST /api/connections/google", s.api.StartConnection)
	group.route("", "POST /api/connections/{ref}/revoke", s.api.RevokeConnection)
	group.route("", "GET /api/intake", s.api.GetIntakeConfig)
	group.route("", "PATCH /api/intake", s.api.PatchIntakeConfig)
	group.route("", "POST /api/intake/run", s.api.RunIntake)
	group.route("", "GET /api/intake/messages", s.api.ListIntakeMessages)
	group.route("", "GET /api/intake/messages/{ref}", s.api.GetIntakeMessage)
	group.route("", "POST /api/intake/messages/{ref}/refresh", s.api.RefreshIntakeMessage)
}

// credential is who is calling: the root credential (the password session) or one
// scoped token, plus the actor the journal records for this request.
type credential struct {
	root  bool
	token entity.Token
	actor actor.From
}

// authenticate resolves the credential and then hands the request to the group it
// belongs to: public, root-only, or scoped.
func (s *server) authenticate(groups routeGroups) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if patternOf(groups.public.mux, r) != "" {
			ctx := actor.With(r.Context(), userActor(""))
			ctx = access.With(ctx, access.From{Root: true})
			groups.public.mux.ServeHTTP(w, r.WithContext(ctx))

			return
		}

		// the SPA is public: its shell has to load before anyone can sign in, and it answers
		// only what the API did not claim above
		if s.web.try(w, r) {
			return
		}

		who, ok := s.identify(w, r)
		if !ok {
			return
		}

		accessFrom := access.From{Root: who.root, Scopes: who.token.Scopes}
		r = r.WithContext(access.With(actor.With(r.Context(), who.actor), accessFrom))

		if patternOf(groups.root.mux, r) != "" {
			if !who.root {
				httpx.WriteError(w, http.StatusForbidden, "forbidden",
					"this route needs the root credential")

				return
			}

			groups.root.mux.ServeHTTP(w, r)

			return
		}

		pattern := patternOf(groups.scoped.mux, r)
		if pattern == "" {
			s.api.NotFound(w, r)

			return
		}

		if !who.root && !who.mayReach(groups.scoped, pattern) {
			httpx.WriteError(w, http.StatusForbidden, "forbidden",
				"this credential cannot reach "+pattern+requiredFor(groups.scoped.scopes[pattern]))

			return
		}

		groups.scoped.mux.ServeHTTP(w, r)
	})
}

// identify is the identity middleware: it answers who this request is, from the
// session cookie or the one credential header, and writes the refusal itself when
// there is no answer.
func (s *server) identify(w http.ResponseWriter, r *http.Request) (credential, bool) {
	ctx := r.Context()

	if session, found, ok := s.identifyCookie(ctx, w, r); !ok {
		return credential{}, false
	} else if found {
		return credential{root: true, actor: userActor(session.Ref)}, true
	}

	presented := handlers.Bearer(r)

	if who, found, ok := s.identifyBearer(ctx, w, presented); !ok {
		return credential{}, false
	} else if found {
		return who, true
	}

	claimed, err := s.auth.HasUser(ctx)
	if err != nil {
		s.writeInternal(ctx, w, err)

		return credential{}, false
	}

	if !claimed {
		// open mode: `POST /api/setup` has not run yet, so there is nothing to protect.
		// Every request is the root credential until the first setup stores a password.
		return credential{root: true, actor: userActor("")}, true
	}

	if presented != "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "unknown or revoked credential")

		return credential{}, false
	}

	if _, cookieErr := r.Cookie(auth.CookieName); cookieErr == nil {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "this session is no longer valid")

		return credential{}, false
	}

	httpx.WriteError(w, http.StatusUnauthorized, "unauthorized",
		"send Authorization: Bearer <credential>")

	return credential{}, false
}

// identifyCookie resolves the browser credential. ok is false only when the
// lookup itself failed and the refusal has already been written.
func (s *server) identifyCookie(
	ctx context.Context,
	w http.ResponseWriter,
	r *http.Request,
) (entity.Session, bool, bool) {
	cookie, err := r.Cookie(auth.CookieName)
	if err != nil {
		return entity.Session{}, false, true
	}

	session, found, err := s.sessions.Verify(ctx, cookie.Value)
	if err != nil {
		s.writeInternal(ctx, w, err)

		return entity.Session{}, false, false
	}

	return session, found, true
}

// identifyBearer resolves the one credential header: a scoped API token first,
// then the instance password it still accepts between signing in and being
// handed a session cookie.
func (s *server) identifyBearer(
	ctx context.Context,
	w http.ResponseWriter,
	presented string,
) (credential, bool, bool) {
	if presented == "" {
		return credential{}, false, true
	}

	if s.tokens != nil {
		token, found, err := s.tokens.Verify(ctx, presented)
		if err != nil {
			s.writeInternal(ctx, w, err)

			return credential{}, false, false
		}

		if found {
			return credential{token: token, actor: userActor(token.Ref)}, true, true
		}
	}

	_, err := s.auth.Authenticate(ctx, presented)
	if err == nil {
		return credential{root: true, actor: userActor("")}, true, true
	}

	if !errors.Is(err, entity.ErrPasswordMismatch) && !errors.Is(err, entity.ErrNotFound) {
		s.writeInternal(ctx, w, err)

		return credential{}, false, false
	}

	return credential{}, false, true
}

func (who credential) mayReach(group routeGroup, pattern string) bool {
	scope, delegated := group.scopes[pattern]
	if !delegated {
		return false
	}

	return who.token.Has(scope)
}

func userActor(tokenRef string) actor.From {
	return actor.From{Kind: constant.AuditActorUser, Ref: tokenRef}
}

func requiredFor(scope string) string {
	if scope == "" {
		return ": it needs the root credential"
	}

	return ": it needs the " + scope + " scope"
}

func (s *server) writeInternal(ctx context.Context, w http.ResponseWriter, err error) {
	s.logger.Error(ctx, "request failed", slog.String("error", err.Error()))
	httpx.WriteServerError(w, "internal error", httpx.RequestID(ctx))
}

func buildDeps(ctx context.Context, process *config.Process) (handlers.Deps, error) {
	extractor, err := config.SelectRail(ctx, process.Cfg, process.Logger)
	if err != nil {
		return handlers.Deps{}, err
	}

	parts, err := filestore.NewParts(filepath.Join(process.Cfg.DataDir, config.DefaultImportDirName))
	if err != nil {
		return handlers.Deps{}, fmt.Errorf("import parts: %w", err)
	}

	store := process.Store

	connector := connections.New(store, store, process.Sealer, google.New(nil, "", "", ""),
		clock.System{})

	captured := captures.New(
		store, process.Ledger, process.Sealer, process.Artifacts, store, extractor, store,
		clock.System{},
	)

	intaker := intake.New(store, captured, store, process.Sealer,
		gmailmail.New(nil, "", connector))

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
		Sealer:            process.Sealer,
		Timezone:          process.Cfg.Timezone,
		Version:           config.Version,
		StartedAt:         process.StartedAt,
		HealthTimeout:     process.Cfg.HealthTimeout,
		MaxBodyBytes:      process.Cfg.MaxBodyBytes,
		MaxArtifactBytes:  process.Cfg.ArtifactMaxBytes,
		ImportMaxBytes:    process.Cfg.ImportMaxBytes,
		ExtractionEnabled: process.Cfg.SnapToJSONAPIKey != "",
		AIAssistance:      process.Cfg.AIAssistance(),
		Logger:            process.Logger,
	}, nil
}

func Serve(ctx context.Context, process *config.Process, handler http.Handler) error {
	cfg := process.Cfg
	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           handler,
		ReadHeaderTimeout: cfg.ReadHeaderTimeout,
		ReadTimeout:       cfg.ReadTimeout,
		WriteTimeout:      cfg.WriteTimeout,
		IdleTimeout:       cfg.IdleTimeout,
	}

	errCh := make(chan error, 1)

	go func() {
		process.Logger.Info(ctx, "listening",
			slog.String("addr", cfg.Addr),
			slog.String("base_currency", process.BaseCurrency),
			slog.Bool("sealed", cfg.Sealed()),
			slog.String("version", config.Version))

		if listenErr := srv.ListenAndServe(); listenErr != nil &&
			!errors.Is(listenErr, http.ErrServerClosed) {
			errCh <- listenErr
		}
	}()

	select {
	case listenErr := <-errCh:
		return fmt.Errorf("serve: %w", listenErr)
	case <-ctx.Done():
		process.Logger.Info(ctx, "shutting down")
	}

	shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), cfg.ShutdownTimeout)
	defer cancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("shutdown: %w", err)
	}

	return nil
}
