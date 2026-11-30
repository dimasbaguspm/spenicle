package httpcmd

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/cmd/http/middlewares"
	"github.com/dimasbaguspm/spenicle/internal/common/access"
	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	webui "github.com/dimasbaguspm/spenicle/web"
)

// server is what the router needs: the handlers, the credential services the
// middleware resolves against, the SPA and the logger.
type server struct {
	api      *handlers.Server
	identify middlewares.Identify
	logger   *logging.Logger
	web      *webAssets
}

// Handler composes the graph from the process and answers the handler to serve.
func Handler(ctx context.Context, process *config.Process) (http.Handler, error) {
	deps, err := BuildDeps(ctx, process)
	if err != nil {
		return nil, err
	}

	return New(deps), nil
}

// New is the whole HTTP surface in one readable chain: recover, observe, log,
// answer CORS, route — and inside the route, identify before the guarded groups.
func New(deps handlers.Deps) http.Handler {
	if deps.Logger == nil {
		deps.Logger = logging.New(telemetry.ComponentHTTP)
	}

	instance := &server{
		api: handlers.New(deps),
		identify: middlewares.Identify{
			Tokens: deps.Tokens, Sessions: deps.Sessions, Logger: deps.Logger,
		},
		logger: deps.Logger,
	}

	if files, ok := webui.Assets(); ok {
		instance.web = newWebAssets(files)
	}

	groups := newGroups(instance.api)

	return httpx.Chain(
		instance.router(groups),
		httpx.Recover(deps.Logger),
		httpx.Observe(routeOf(groups.public, groups.root, groups.scoped)),
		httpx.Log(deps.Logger),
		httpx.CORS(),
	)
}

// router answers a request from the group it belongs to, and only then: the public
// mux first, the SPA second, and everything else behind one credential check.
func (s *server) router(groups routeGroups) http.Handler {
	guarded := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case patternOf(groups.root, r) != "":
			groups.root.ServeHTTP(w, r)
		case patternOf(groups.scoped, r) != "":
			groups.scoped.ServeHTTP(w, r)
		default:
			s.api.NotFound(w, r)
		}
	})

	protected := s.identify.Middleware()(guarded)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if patternOf(groups.public, r) != "" {
			ctx := actor.With(r.Context(), actor.From{Kind: constant.AuditActorUser})
			groups.public.ServeHTTP(w, r.WithContext(access.With(ctx, access.From{Root: true})))

			return
		}

		// the SPA is public: its shell has to load before anyone can sign in, and it
		// answers only what the API did not claim above
		if s.web.try(w, r) {
			return
		}

		protected.ServeHTTP(w, r)
	})
}

// Serve runs the listener until the context is cancelled, then drains it.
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
