// Package routes is the API's whole surface as data: one entry per pattern, carrying
// the scope a token needs to reach it, the group it is mounted in, the handler that
// answers it, and any middleware of its own.
//
// The table is the only place a pattern is written down. The router mounts it, the
// OpenAPI generator reads it, and the UAT contract test compares it against
// `openapi.json`, so a published route and the scope it demands cannot drift apart.
package routes

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
)

// Group is the surface a route belongs to, and the credential that may reach it.
type Group string

const (
	// Public answers with no credential at all.
	Public Group = "public"
	// Root is the owner: a session cookie, never a token.
	Root Group = "root"
	// Scoped is a session or a token carrying the scope the entry names.
	Scoped Group = "scoped"
)

// Route is one entry of the table.
type Route struct {
	Method string
	Path   string
	// Scope is the token scope that reaches a Scoped route; it is empty for Public
	// and Root, which is also what the OpenAPI document publishes.
	Scope string
	Group Group

	Handler http.HandlerFunc

	// Middlewares wrap this route only, innermost last. Every route today is
	// governed by its group, so the field is empty — it exists so a single route
	// that needs one more step does not have to grow a second router.
	Middlewares []func(http.Handler) http.Handler
}

// Pattern is the form a ServeMux and the route table both speak: `GET /api/entries`.
func (r Route) Pattern() string { return r.Method + " " + r.Path }

// Wrap applies the route's own middleware, innermost first.
func (r Route) Wrap(handler http.Handler) http.Handler {
	for index := len(r.Middlewares) - 1; index >= 0; index-- {
		handler = r.Middlewares[index](handler)
	}

	return handler
}

func public(method, path string, handler http.HandlerFunc) Route {
	return Route{Method: method, Path: path, Group: Public, Handler: handler}
}

func root(method, path string, handler http.HandlerFunc) Route {
	return Route{Method: method, Path: path, Group: Root, Handler: handler}
}

func scoped(method, path, scope string, handler http.HandlerFunc) Route {
	return Route{Method: method, Path: path, Scope: scope, Group: Scoped, Handler: handler}
}

// All answers the whole surface, in the order the credential check walks it: the
// public mux first, then the root mux, then the scoped one.
func All(api *handlers.Server) []Route {
	public, root, scoped := PublicRoutes(api), RootRoutes(api), ScopedRoutes(api)

	out := make([]Route, 0, len(public)+len(root)+len(scoped))
	out = append(out, public...)
	out = append(out, root...)
	out = append(out, scoped...)

	return out
}
