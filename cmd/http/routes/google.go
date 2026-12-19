package routes

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
)

func googleRootRoutes(api *handlers.Server) []Route {
	return []Route{
		root(http.MethodGet, "/api/google", api.GetGoogle),
		root(http.MethodPost, "/api/google/client", api.SaveGoogleClient),
		root(http.MethodPost, "/api/google/mailbox/authorize", api.AuthorizeMailbox),
		root(http.MethodPost, "/api/google/mailbox/revoke", api.RevokeMailbox),
		root(http.MethodPost, "/api/google/signin/link", api.StartGoogleSignInLink),
		root(http.MethodPost, "/api/google/signin/unlink", api.UnlinkGoogleSignIn),
	}
}

func googlePublicRoutes(api *handlers.Server) []Route {
	return []Route{
		public(http.MethodGet, "/api/google/signin", api.StartGoogleSignIn),
		public(http.MethodGet, "/api/google/callback", api.CompleteGoogleCallback),
	}
}
