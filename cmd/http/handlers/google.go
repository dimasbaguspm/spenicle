package handlers

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
	"github.com/dimasbaguspm/spenicle/internal/module/google"
)

const (
	googleStateCookie  = "spenicle_google_state"
	googleStateTTL     = 10 * 60
	googleCallbackPath = "/api/google/callback"
	disconnectedStatus = "disconnected"
)

type googleClientRequest struct {
	ClientID     string `json:"client_id"     validate:"required,min=8,max=200"`
	ClientSecret string `json:"client_secret" validate:"required,min=8,max=200"`
}

type googleClientStatusResponse struct {
	Configured bool `json:"configured"`
}

type googleSigninStatusResponse struct {
	Linked   bool   `json:"linked"`
	Email    string `json:"email,omitempty"`
	LinkedAt string `json:"linked_at,omitempty"`
}

type connectionResponse struct {
	Ref             string   `json:"ref,omitempty"     pattern:"^[0-9a-f]{32}$"`
	Provider        string   `json:"provider"`
	Status          string   `json:"status"`
	Account         string   `json:"account,omitempty"`
	Scopes          []string `json:"scopes,omitempty"`
	AccessExpiresAt string   `format:"date-time"       json:"access_expires_at,omitempty"`
	LastRefreshedAt string   `format:"date-time"       json:"last_refreshed_at,omitempty"`
	RevokedAt       string   `format:"date-time"       json:"revoked_at,omitempty"`
}

type googleStatusResponse struct {
	Client  googleClientStatusResponse `json:"client"`
	Signin  googleSigninStatusResponse `json:"signin"`
	Mailbox connectionResponse         `json:"mailbox"`
}

type connectionStartResponse struct {
	AuthorizeURL string `json:"authorize_url"`
	State        string `json:"state"`
}

// @Summary     Google OAuth client, sign-in link and mailbox status
// @Description Root only. Reports whether the shared Google OAuth client is configured, whether a Google account is linked for sign-in and whether a Gmail mailbox grant is stored; never returns a secret, token or Google subject.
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

	s.writeGoogleStatus(ctx, w)
}

// @Summary     Save the shared Google OAuth client credentials
// @Description Root only. Seals the client id and secret used by both Gmail reading and Google sign-in; the secret is never echoed back. Answers the aggregate Google status.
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

	if _, err := s.deps.Google.SaveClient(ctx, request.ClientID, request.ClientSecret); err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	s.writeGoogleStatus(ctx, w)
}

// @Summary     Start Gmail reading with the stored Google OAuth client
// @Description Root only. Uses the sealed Google client credentials and answers the Google authorize URL for the mailbox grant; the callback URL is this instance's own `/api/google/callback`.
// @Tags        google
// @Produce     json
// @Success     201 {object} connectionStartResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/google/mailbox/authorize [post]
func (s *Server) AuthorizeMailbox(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.AuthorizeMailbox")
	defer endSpan()

	authorization, err := s.deps.Connections.StartMailbox(ctx, googleCallbackURL(r))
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

// @Summary     Disconnect the Gmail mailbox grant
// @Description Root only. Revokes the current Google mailbox connection and keeps the row; a capture that already arrived keeps its evidence.
// @Tags        google
// @Produce     json
// @Success     200 {object} googleStatusResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/google/mailbox/revoke [post]
func (s *Server) RevokeMailbox(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.RevokeMailbox")
	defer endSpan()

	if _, err := s.deps.Connections.Revoke(ctx); err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	s.writeGoogleStatus(ctx, w)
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
// @Router      /api/google/signin/link [post]
func (s *Server) StartGoogleSignInLink(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.StartLink")
	defer endSpan()

	authorization, err := s.deps.Google.StartSignIn(ctx, "link", googleCallbackURL(r))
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
// @Description Root only. Clears the linked Google account while the instance password remains the master credential. Answers the aggregate Google status.
// @Tags        google
// @Produce     json
// @Success     200 {object} googleStatusResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/google/signin/unlink [post]
func (s *Server) UnlinkGoogleSignIn(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.Unlink")
	defer endSpan()

	if _, err := s.deps.Google.ClearSignIn(ctx); err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	s.writeGoogleStatus(ctx, w)
}

// @Summary     Start Sign in with Google
// @Description Public. Redirects the browser to Google when the instance has a configured client and linked owner Google account; otherwise returns to the login screen with a safe error code.
// @Tags        auth
// @Success     302
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/google/signin [get]
func (s *Server) StartGoogleSignIn(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.SignInStart")
	defer endSpan()

	status, err := s.deps.Google.Status(ctx)
	if err != nil {
		http.Redirect(w, r, "/?google=failed", http.StatusFound)

		return
	}

	if !status.ClientConfigured || !status.Linked {
		http.Redirect(w, r, "/?google=unlinked", http.StatusFound)

		return
	}

	authorization, err := s.deps.Google.StartSignIn(ctx, "login", googleCallbackURL(r))
	if err != nil {
		http.Redirect(w, r, "/?google=failed", http.StatusFound)

		return
	}

	setGoogleStateCookie(w, r, authorization.State)
	http.Redirect(w, r, authorization.AuthorizeURL, http.StatusFound)
}

// @Summary     Finish a Google OAuth callback
// @Description Public callback for Google. Verifies the browser-bound state cookie; the signed state purpose selects mailbox, sign-in or link. A mailbox grant returns to the Google page with `?google=mailbox-linked`; login issues the ordinary session cookie and redirects to `/?google=signed-in`; link requires the current owner session and redirects to `/manage/access/google?google=linked`; failures redirect to a safe error code.
// @Tags        auth
// @Param       code query string false "Google authorization code"
// @Param       state query string false "Google OAuth state"
// @Param       error query string false "Google OAuth error"
// @Success     302
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/google/callback [get]
func (s *Server) CompleteGoogleCallback(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Google.Callback")
	defer endSpan()

	query := r.URL.Query()
	state := query.Get("state")
	purpose := google.StatePurpose(state)

	if googleError := query.Get("error"); googleError != "" {
		s.deps.Logger.Warn(ctx, "google authorisation refused",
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

	clearGoogleStateCookie(w, r)

	if purpose == "mailbox" {
		s.completeMailboxCallback(ctx, w, r, code, state, stateCookie)

		return
	}

	s.completeSignInCallback(ctx, w, r, google.SignInCompleteInput{
		Code: code, State: state, StateCookie: stateCookie, Purpose: purpose,
		RedirectURL: googleCallbackURL(r),
	})
}

func (s *Server) completeMailboxCallback(
	ctx context.Context,
	w http.ResponseWriter,
	r *http.Request,
	code, state, stateCookie string,
) {
	_, err := s.deps.Connections.Complete(ctx, connections.CompleteInput{
		Code: code, State: state, StateCookie: stateCookie,
		RedirectURL: googleCallbackURL(r),
	})
	if err != nil {
		http.Redirect(w, r, googleReturnURL("mailbox", "failed"), http.StatusFound)

		return
	}

	http.Redirect(w, r, "/manage/access/google?google=mailbox-linked", http.StatusFound)
}

func (s *Server) completeSignInCallback(
	ctx context.Context,
	w http.ResponseWriter,
	r *http.Request,
	in google.SignInCompleteInput,
) {
	grant, err := s.deps.Google.CompleteSignIn(ctx, in)
	if err != nil {
		http.Redirect(w, r, googleReturnURL(in.Purpose, "failed"), http.StatusFound)

		return
	}

	if in.Purpose == "link" {
		s.finishGoogleLink(ctx, w, r, grant)

		return
	}

	s.finishGoogleLogin(ctx, w, r, grant)
}

func (s *Server) finishGoogleLink(
	ctx context.Context,
	w http.ResponseWriter,
	r *http.Request,
	grant entity.OAuthGrant,
) {
	if !s.googleLinkSession(ctx, r) {
		http.Redirect(w, r, googleReturnURL("link", "failed"), http.StatusFound)

		return
	}

	if _, err := s.deps.Google.SaveSignIn(ctx, grant); err != nil {
		http.Redirect(w, r, googleReturnURL("link", "failed"), http.StatusFound)

		return
	}

	http.Redirect(w, r, "/manage/access/google?google=linked", http.StatusFound)
}

func (s *Server) finishGoogleLogin(
	ctx context.Context,
	w http.ResponseWriter,
	r *http.Request,
	grant entity.OAuthGrant,
) {
	matched, err := s.deps.Google.SignInMatches(ctx, grant.Sub)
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

func (s *Server) writeGoogleStatus(ctx context.Context, w http.ResponseWriter) {
	googleStatus, err := s.deps.Google.Status(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	connection, found, err := s.deps.Connections.Status(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, googleStatusResponse{
		Client: googleClientStatusResponse{Configured: googleStatus.ClientConfigured},
		Signin: googleSigninStatusResponse{
			Linked:   googleStatus.Linked,
			Email:    googleStatus.Email,
			LinkedAt: googleStatus.LinkedAt,
		},
		Mailbox: toConnectionResponse(connection, found),
	})
}

func toConnectionResponse(connection entity.Connection, found bool) connectionResponse {
	if !found {
		return connectionResponse{Provider: constant.ProviderGoogle, Status: disconnectedStatus}
	}

	response := connectionResponse{
		Ref:      connection.Ref,
		Provider: connection.Provider,
		Status:   connection.Status,
		Account:  connection.Account,
		Scopes:   connection.Scopes,
	}

	if !connection.AccessExpiresAt.IsZero() {
		response.AccessExpiresAt = connection.AccessExpiresAt.Format(constant.TimestampLayout)
	}

	if !connection.LastRefreshedAt.IsZero() {
		response.LastRefreshedAt = connection.LastRefreshedAt.Format(constant.TimestampLayout)
	}

	if connection.RevokedAt != nil {
		response.RevokedAt = connection.RevokedAt.Format(constant.TimestampLayout)
	}

	return response
}

func googleReturnURL(purpose, result string) string {
	if purpose == "link" || purpose == "mailbox" {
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

func googleCallbackURL(r *http.Request) string {
	scheme := "http"
	if secureRequest(r) {
		scheme = "https"
	}

	return scheme + "://" + r.Host + googleCallbackPath
}

func setGoogleStateCookie(w http.ResponseWriter, r *http.Request, state string) {
	//nolint:gosec // G124: Secure, HttpOnly and SameSite are all set from the request; TTL is short
	http.SetCookie(w, &http.Cookie{
		Name:     googleStateCookie,
		Value:    state,
		Path:     "/api/google",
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
		Path:     "/api/google",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   secureRequest(r),
		MaxAge:   -1,
	})
}
