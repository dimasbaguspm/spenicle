// Package middlewares holds the two decisions the router makes before a handler
// runs: who is calling, and whether that caller may reach this group.
//
// They are ordinary `func(http.Handler) http.Handler` values, so the composition in
// `cmd/http/handler.go` is a chain of small steps rather than one function that
// knows about credentials, routing and rendering at once.
package middlewares

import (
	"context"
	"log/slog"
	"net/http"
	"strings"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/access"
	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
)

// Identify is what a request may present, and the dependencies that answer it.
type Identify struct {
	Tokens   tokens.Contract
	Sessions auth.Sessions
	Logger   *logging.Logger
}

// Credential is who the request turned out to be: the owner (a session) or one
// scoped token, plus the actor the journal records for this request.
type Credential struct {
	Root  bool
	Token entity.Token
	Actor actor.From
}

// Middleware resolves the caller and writes the refusal itself when there is no
// answer. There are exactly two credentials and no third: an explicit
// `Authorization: Bearer` header, which is an agent's API token, and the browser's
// session cookie. An explicit header outranks the ambient cookie, so a request that
// names a token is judged on that token instead of falling back to the session.
func (i Identify) Middleware() func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			who, ok := i.identify(w, r)
			if !ok {
				return
			}

			ctx := actor.With(r.Context(), who.Actor)
			ctx = access.With(ctx, access.From{Root: who.Root, Scopes: who.Token.Scopes})

			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func (i Identify) identify(w http.ResponseWriter, r *http.Request) (Credential, bool) {
	ctx := r.Context()

	presented := ""
	if strings.TrimSpace(r.Header.Get("Authorization")) != "" {
		presented = handlers.Bearer(r)
		if presented == "" {
			httpx.WriteError(w, http.StatusUnauthorized, "unauthorized",
				"Authorization must be Bearer <token>")

			return Credential{}, false
		}
	}

	if presented == "" {
		return i.identifyCookie(w, r)
	}

	if i.Tokens == nil {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "unknown credential")

		return Credential{}, false
	}

	token, found, err := i.Tokens.Verify(ctx, presented)
	if err != nil {
		return Credential{}, i.fail(ctx, w, err)
	}

	if !found {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "unknown or revoked credential")

		return Credential{}, false
	}

	return Credential{Token: token, Actor: userActor(token.Ref)}, true
}

func (i Identify) identifyCookie(w http.ResponseWriter, r *http.Request) (Credential, bool) {
	cookie, err := r.Cookie(auth.CookieName)
	if err != nil {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized",
			"sign in, or send Authorization: Bearer <token>")

		return Credential{}, false
	}

	verification, err := i.Sessions.Verify(r.Context(), cookie.Value)
	if err != nil {
		return Credential{}, i.fail(r.Context(), w, err)
	}

	if !verification.Found {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized",
			"this session is no longer valid: sign in again")

		return Credential{}, false
	}

	if verification.Refreshed {
		handlers.SetSessionCookie(w, r, cookie.Value)
	}

	return Credential{Root: true, Actor: userActor(verification.Session.Ref)}, true
}

func (i Identify) fail(ctx context.Context, w http.ResponseWriter, err error) bool {
	i.Logger.Error(ctx, "request failed", slog.String("error", err.Error()))
	httpx.WriteServerError(w, "internal error", httpx.RequestID(ctx))

	return false
}

func userActor(ref string) actor.From {
	return actor.From{Kind: constant.AuditActorUser, Ref: ref}
}
