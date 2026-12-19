package routes

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
)

// PublicRoutes need no credential: the published OpenAPI document, a liveness
// probe, the one read a client makes before it holds anything, the OAuth callback
// the provider redirects a browser to, and the two halves of signing in — sign-out
// is here because a client holding a cookie that already stopped verifying must
// still be able to clear it.
func PublicRoutes(api *handlers.Server) []Route {
	return []Route{
		public(http.MethodGet, "/api/openapi.json", api.OpenAPI),
		public(http.MethodGet, "/healthz", api.Health),
		public(http.MethodGet, "/api/bootstrap", api.Bootstrap),
		public(http.MethodGet, "/api/connections/google/callback", api.CompleteConnection),
		public(http.MethodPost, "/api/auth/sign-in", api.SignIn),
		public(http.MethodPost, "/api/auth/sign-out", api.SignOut),
		public(http.MethodGet, "/api/auth/google", api.StartGoogleSignIn),
		public(http.MethodGet, "/api/auth/google/callback", api.CompleteGoogleSignIn),
	}
}
