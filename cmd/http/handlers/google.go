package handlers

import (
	"context"
	"log/slog"
	"net/http"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
)

const (
	googleStateCookie = "spenicle_google_state"
	googleStateTTL    = 10 * 60
)

type googleClientRequest struct {
	ClientID     string `json:"client_id"     validate:"required,min=8,max=200"`
	ClientSecret string `json:"client_secret" validate:"required,min=8,max=200"`
}

type googleRedirectRequest struct {
	RedirectURL string `json:"redirect_url" validate:"required,url,max=500"`
}

type googleStatusResponse struct {
	ClientConfigured bool   `json:"client_configured"`
	SignInLinked     bool   `json:"signin_linked"`
	SignInEmail      string `json:"signin_email,omitempty"`
	SignInLinkedAt   string `json:"signin_linked_at,omitempty"`
}

func toGoogleStatus(status connections.GoogleSignInStatus) googleStatusResponse {
	return googleStatusResponse{
		ClientConfigured: status.ClientConfigured,
		SignInLinked:     status.Linked,
		SignInEmail:      status.Email,
		SignInLinkedAt:   status.LinkedAt,
	}
}

// @Summary     Google OAuth client and sign-in link status
// @Description Root only. Reports whether the shared Google OAuth client is configured and whether an owner Google account is linked for sign-in; never returns the client secret or Google subject.
// @Tags        google
// @Produce     json
// @Success     200 {object} googleStatusResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/google [get]
func (s *Server) GetGoogle(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.Get")
	defer endSpan()

	status, err := s.deps.Connections.GoogleSignInStatus(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toGoogleStatus(status))
}

// @Summary     Save the shared Google OAuth client credentials
// @Description Root only. Seals the client id and secret used by both Gmail reading and Google sign-in; the secret is never echoed back.
// @Tags        google
// @Accept      json
// @Param       body body googleClientRequest true "Google OAuth client credentials"
// @Produce     json
// @Success     200 {object} googleStatusResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/google/client [post]
func (s *Server) SaveGoogleClient(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.SaveClient")
	defer endSpan()

	var request googleClientRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	if err := s.deps.Connections.SaveClient(ctx, request.ClientID, request.ClientSecret); err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	status, err := s.deps.Connections.GoogleSignInStatus(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toGoogleStatus(status))
}

// @Summary     Start Gmail reading with the stored Google OAuth client
// @Description Root only. Uses the sealed Google client credentials and answers the Google authorize URL for the mailbox grant.
// @Tags        google
// @Accept      json
// @Param       body body googleRedirectRequest true "mailbox callback URL"
// @Produce     json
// @Success     201 {object} connectionStartResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/connections/google/authorize [post]
func (s *Server) StartStoredConnection(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Connections.StartStored")
	defer endSpan()

	var request googleRedirectRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	authorization, err := s.deps.Connections.StartMailbox(ctx, request.RedirectURL)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusCreated, connectionStartResponse{
		AuthorizeURL: authorization.AuthorizeURL,
		State:        authorization.State,
	})
}

// @Summary     Start linking the owner Google account for sign-in
// @Description Root only. Uses the stored Google client and answers a Google authorize URL with a browser-bound state cookie; the callback links the Google subject to this owner.
// @Tags        google
// @Produce     json
// @Success     201 {object} connectionStartResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/auth/google/link [post]
func (s *Server) StartGoogleSignInLink(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.StartLink")
	defer endSpan()

	authorization, err := s.deps.Connections.StartGoogleSignIn(
		ctx, "link", googleCallbackURL(r, "/api/auth/google/callback"),
	)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	setGoogleStateCookie(w, r, authorization.State)
	httpx.WriteJSON(w, http.StatusCreated, connectionStartResponse{
		AuthorizeURL: authorization.AuthorizeURL,
		State:        authorization.State,
	})
}

// @Summary     Unlink Google sign-in from the owner
// @Description Root only. Clears the linked Google account while the instance password remains the master credential.
// @Tags        google
// @Produce     json
// @Success     200 {object} googleStatusResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/auth/google [delete]
func (s *Server) UnlinkGoogleSignIn(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.Unlink")
	defer endSpan()

	status, err := s.deps.Connections.ClearGoogleSignIn(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toGoogleStatus(status))
}

// @Summary     Start Sign in with Google
// @Description Public. Redirects the browser to Google when the instance has a configured client and linked owner Google account; otherwise returns to the login screen with a safe error code.
// @Tags        auth
// @Success     302
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/auth/google [get]
func (s *Server) StartGoogleSignIn(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.SignInStart")
	defer endSpan()

	status, err := s.deps.Connections.GoogleSignInStatus(ctx)
	if err != nil {
		http.Redirect(w, r, "/?google=failed", http.StatusFound)

		return
	}

	if !status.ClientConfigured || !status.Linked {
		http.Redirect(w, r, "/?google=unlinked", http.StatusFound)

		return
	}

	authorization, err := s.deps.Connections.StartGoogleSignIn(
		ctx, "login", googleCallbackURL(r, "/api/auth/google/callback"),
	)
	if err != nil {
		http.Redirect(w, r, "/?google=failed", http.StatusFound)

		return
	}

	setGoogleStateCookie(w, r, authorization.State)
	http.Redirect(w, r, authorization.AuthorizeURL, http.StatusFound)
}

// @Summary     Finish Sign in with Google or Google link
// @Description Public callback for Google. Verifies the browser-bound state cookie, exchanges the code, requires the linked Google subject for login, sets the session cookie and redirects to `/?google=signed-in` (which the SPA consumes before its route guard) or a safe error code.
// @Tags        auth
// @Param       code query string false "Google authorization code"
// @Param       state query string false "Google OAuth state"
// @Param       error query string false "Google OAuth error"
// @Success     302
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/auth/google/callback [get]
func (s *Server) CompleteGoogleSignIn(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.SignInComplete")
	defer endSpan()

	query := r.URL.Query()
	state := query.Get("state")

	purpose, _, found := strings.Cut(state, ".")
	if !found || (purpose != "login" && purpose != "link") {
		purpose = "login"
	}

	if googleError := query.Get("error"); googleError != "" {
		s.deps.Logger.Warn(ctx, "google sign-in refused",
			slog.String("error", googleError),
			slog.String("description", query.Get("error_description")))
		http.Redirect(w, r, googleReturnURL(purpose, "denied"), http.StatusFound)

		return
	}

	code := query.Get("code")
	if code == "" || state == "" {
		http.Redirect(w, r, googleReturnURL(purpose, "failed"), http.StatusFound)

		return
	}

	stateCookie := ""
	if cookie, err := r.Cookie(googleStateCookie); err == nil {
		stateCookie = cookie.Value
	}

	grant, err := s.deps.Connections.CompleteGoogleSignIn(ctx, connections.SignInCompleteInput{
		Code: code, State: state, StateCookie: stateCookie, Purpose: purpose,
		RedirectURL: googleCallbackURL(r, "/api/auth/google/callback"),
	})
	clearGoogleStateCookie(w, r)

	if err != nil {
		http.Redirect(w, r, googleReturnURL(purpose, "failed"), http.StatusFound)

		return
	}

	if purpose == "link" {
		s.finishGoogleLink(ctx, w, r, grant)

		return
	}

	s.finishGoogleLogin(ctx, w, r, grant)
}

func (s *Server) finishGoogleLink(
	ctx context.Context,
	w http.ResponseWriter,
	r *http.Request,
	grant connections.Grant,
) {
	if !s.googleLinkSession(ctx, r) {
		http.Redirect(w, r, googleReturnURL("link", "failed"), http.StatusFound)

		return
	}

	if _, err := s.deps.Connections.SaveGoogleSignIn(ctx, grant); err != nil {
		http.Redirect(w, r, googleReturnURL("link", "failed"), http.StatusFound)

		return
	}

	http.Redirect(w, r, "/manage/access/google?google=linked", http.StatusFound)
}

func (s *Server) finishGoogleLogin(
	ctx context.Context,
	w http.ResponseWriter,
	r *http.Request,
	grant connections.Grant,
) {
	matched, err := s.deps.Connections.GoogleSignInMatches(ctx, grant.Sub)
	if err != nil || !matched {
		s.clearBrowserSession(ctx, w, r)
		http.Redirect(w, r, googleReturnURL("login", "unlinked"), http.StatusFound)

		return
	}

	_, credential, issueErr := s.deps.Sessions.Issue(ctx, s.deviceOf(r))
	if issueErr != nil {
		http.Redirect(w, r, "/?google=failed", http.StatusFound)

		return
	}

	SetSessionCookie(w, r, credential)
	// the session cookie is HttpOnly, so the client learns of the server's answer from the URL
	// and keeps its own local memory before the route guard runs
	http.Redirect(w, r, "/?google=signed-in", http.StatusFound)
}

func googleReturnURL(purpose, result string) string {
	if purpose == "link" {
		return "/manage/access/google?google=" + result
	}

	return "/?google=" + result
}

func (s *Server) clearBrowserSession(ctx context.Context, w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(auth.CookieName); err == nil {
		if verification, verifyErr := s.deps.Sessions.Verify(ctx, cookie.Value); verifyErr == nil && verification.Found {
			_, _ = s.deps.Sessions.Revoke(ctx, verification.Session.Ref)
		}
	}

	clearSessionCookie(w, r)
}

func (s *Server) googleLinkSession(ctx context.Context, r *http.Request) bool {
	cookie, err := r.Cookie(auth.CookieName)
	if err != nil {
		return false
	}

	verification, err := s.deps.Sessions.Verify(ctx, cookie.Value)

	return err == nil && verification.Found
}

func googleCallbackURL(r *http.Request, path string) string {
	scheme := "http"
	if secureRequest(r) {
		scheme = "https"
	}

	return scheme + "://" + r.Host + path
}

func setGoogleStateCookie(w http.ResponseWriter, r *http.Request, state string) {
	//nolint:gosec // G124: Secure, HttpOnly and SameSite are all set from the request; TTL is short
	http.SetCookie(w, &http.Cookie{
		Name:     googleStateCookie,
		Value:    state,
		Path:     "/api/auth/google",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   secureRequest(r),
		MaxAge:   googleStateTTL,
	})
}

func clearGoogleStateCookie(w http.ResponseWriter, r *http.Request) {
	//nolint:gosec // G124: Secure, HttpOnly and SameSite are all set from the request
	http.SetCookie(w, &http.Cookie{
		Name:     googleStateCookie,
		Value:    "",
		Path:     "/api/auth/google",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   secureRequest(r),
		MaxAge:   -1,
	})
}
