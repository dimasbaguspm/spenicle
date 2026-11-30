package httpcmd

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/cmd/http/middlewares"
	"github.com/dimasbaguspm/spenicle/cmd/http/routes"
)

// Route is what the table publishes: the OpenAPI generator reads it, so a
// documented path and the scope it demands can only come from `cmd/http/routes`.
type Route = routes.Route

// Routes answers the whole surface, in the order the credential check walks it.
func Routes() []Route { return routes.All(nil) }

const notFoundPattern = "/*"

// routeGroups is the request's three possible homes, tried in this order: no
// credential, the owner, and any credential carrying a route's scope.
type routeGroups struct {
	public *http.ServeMux
	root   *http.ServeMux
	scoped *http.ServeMux
}

// mount registers every entry on the mux with a guard wrapped around it. The guard
// is chosen per route, so the rule a route obeys lives beside the route.
func mount(
	mux *http.ServeMux,
	entries []routes.Route,
	guard func(routes.Route) middlewares.Middleware,
) {
	for _, entry := range entries {
		mux.Handle(entry.Pattern(), entry.Wrap(guard(entry)(entry.Handler)))
	}
}

func newGroups(api *handlers.Server) routeGroups {
	groups := routeGroups{
		public: http.NewServeMux(),
		root:   http.NewServeMux(),
		scoped: http.NewServeMux(),
	}

	mount(groups.public, routes.PublicRoutes(api), openToEveryone)
	mount(groups.root, routes.RootRoutes(api), rootOnly)
	mount(groups.scoped, routes.ScopedRoutes(api), scopedByRoute)

	return groups
}

func openToEveryone(routes.Route) middlewares.Middleware {
	return func(next http.Handler) http.Handler { return next }
}

func rootOnly(routes.Route) middlewares.Middleware { return middlewares.RequireRoot() }

func scopedByRoute(entry routes.Route) middlewares.Middleware {
	return middlewares.RequireScope(entry.Scope, entry.Pattern())
}

func patternOf(mux *http.ServeMux, r *http.Request) string {
	_, pattern := mux.Handler(r)

	return pattern
}

// routeOf is the template a span and a metric label carry: the pattern the mux
// matched, never the URL a caller typed.
func routeOf(muxes ...*http.ServeMux) func(*http.Request) string {
	return func(r *http.Request) string {
		for _, mux := range muxes {
			if pattern := patternOf(mux, r); pattern != "" {
				return pattern
			}
		}

		return notFoundPattern
	}
}
