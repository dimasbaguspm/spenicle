package middlewares

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/access"
	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
)

// Middleware is the stdlib shape, named so a route entry can carry a list of them
// without every caller having to spell out the signature.
type Middleware = func(http.Handler) http.Handler

// RequireRoot refuses anyone who is not the owner. Mounted around the whole root
// group, so a token cannot reach a route that mints, revokes or renames a
// credential — the refusal happens before the handler is resolved.
func RequireRoot() Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !access.Current(r.Context()).Root {
				httpx.WriteError(w, http.StatusForbidden, "forbidden",
					"this route needs the root credential")

				return
			}

			next.ServeHTTP(w, r)
		})
	}
}

// RequireScope refuses a caller that is neither the owner nor a token carrying the
// scope. An empty scope means the route is not delegated at all, so only the owner
// reaches it — which is how an unscoped route stays out of a token's reach without a
// second table saying so. The pattern is carried into the message so a client can
// quote the route it was refused on.
func RequireScope(scope, pattern string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			from := access.Current(r.Context())

			switch {
			case from.Root:
				next.ServeHTTP(w, r)
			case scope == "":
				httpx.WriteError(w, http.StatusForbidden, "forbidden",
					"this route needs the root credential")

				return
			case !from.Has(scope):
				httpx.WriteError(w, http.StatusForbidden, "forbidden",
					"this credential cannot reach "+pattern+": it needs the "+scope+" scope")

				return
			default:
				next.ServeHTTP(w, r)
			}
		})
	}
}
