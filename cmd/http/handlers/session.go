package handlers

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/list"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
)

type passwordChangeRequest struct {
	CurrentPassword string              `json:"current_password" validate:"required"`
	NewPassword     string              `json:"new_password"     validate:"required,min=8,max=200"`
	Token           *tokenCreateRequest `json:"token,omitempty"`
}

type passwordChangeResponse struct {
	settingsResponse

	Token *tokenIssuedResponse `json:"token,omitempty"`
}

type settingsPatchRequest struct {
	Name string `json:"name" validate:"omitempty,min=1,max=80"`
}

type settingsResponse struct {
	Name              string `json:"name"               maxLength:"80" minLength:"1"`
	BaseCurrency      string `json:"base_currency"      maxLength:"3"  minLength:"3"`
	Timezone          string `json:"timezone"`
	ExtractionEnabled bool   `json:"extraction_enabled"`
	AIAssistance      bool   `json:"ai_assistance"`
}

// @Summary     Replace the instance password
// @Description Root credential only. The old password must match; the new one is at least 8 characters, mixing lower and upper case with a digit and a symbol, and is stored as a PBKDF2 hash on the owner row. Every session dies with it, so the client signs in again; an optional `token` mints an API token in the same call, and its plaintext exists exactly once, in this response.
// @Tags        settings
// @Accept      json
// @Param       body body passwordChangeRequest true "the request body"
// @Produce     json
// @Success     200 {object} passwordChangeResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     429 {object} httpx.ErrorBody "rate_limited"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/password [post]
func (s *Server) ChangePassword(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Session.ChangePassword")
	defer endSpan()

	var request passwordChangeRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	finish, allowed := s.beginPasswordAttempt(w, r)
	if !allowed {
		return
	}

	user, err := s.deps.Auth.SetPassword(ctx, request.CurrentPassword, request.NewPassword)
	finish(errors.Is(err, entity.ErrPasswordMismatch))

	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if s.deps.Databases != nil {
		if syncErr := s.deps.Databases.SyncPassword(ctx, databaseSlug(r), user.PasswordHash); syncErr != nil {
			s.InternalError(ctx, w, syncErr)

			return
		}
	}

	settings, err := s.deps.Settings.Load(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	capabilities, err := s.capabilities(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	named, _, err := s.deps.Auth.User(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	response := passwordChangeResponse{
		settingsResponse: toSettingsResponse(settings, named.Name, capabilities),
	}

	if request.Token != nil {
		issued, tokenErr := s.issueToken(ctx, *request.Token)
		if tokenErr != nil {
			s.writeClassified(ctx, w, tokenErr)

			return
		}

		response.Token = &issued
	}

	httpx.WriteJSON(w, http.StatusOK, response)
}

func (s *Server) issueToken(ctx context.Context, request tokenCreateRequest) (tokenIssuedResponse, error) {
	// an instance with no owner row has nothing to sign in with: minting a token would hand out a
	// credential that no claim was ever made against, so the client is sent to the wizard instead
	// the boot generates an owner row and prints its password, so there is always one;
	// a missing row means the database was replaced under a running process
	claimed, err := s.deps.Auth.HasUser(ctx)
	if err != nil {
		return tokenIssuedResponse{}, err
	}

	if !claimed {
		return tokenIssuedResponse{}, fmt.Errorf(
			"%w: this instance has no owner row; check the boot log", entity.ErrSetupRequired)
	}

	token, plain, err := s.deps.Tokens.Create(ctx, tokens.CreateInput{
		Name:      request.Name,
		Scopes:    request.Scopes,
		ExpiresAt: request.ExpiresAt,
	})
	if err != nil {
		return tokenIssuedResponse{}, err
	}

	return tokenIssuedResponse{tokenResponse: toTokenResponse(token), Token: plain}, nil
}

// @Summary     Rename the owner
// @Description The one patchable field. The name is decorative — it labels the ledger and nothing else — so it is not a credential change: no session is revoked. The base currency and the timezone stay fixed at the first boot: a body that asks for them is `400 invalid_json` (an unknown field), and a body that names nothing is `422 empty_patch`.
// @Tags        settings
// @Accept      json
// @Param       body body settingsPatchRequest true "the request body"
// @Produce     json
// @Success     200 {object} settingsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody "empty_patch"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings [patch]
func (s *Server) PatchSettings(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Settings.Patch")
	defer endSpan()

	var request settingsPatchRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	if strings.TrimSpace(request.Name) == "" {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "empty_patch", "nothing to change")

		return
	}

	if _, err := s.deps.Auth.SetName(ctx, request.Name); err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if s.deps.Databases != nil {
		if syncErr := s.deps.Databases.SyncName(ctx, databaseSlug(r), strings.TrimSpace(request.Name)); syncErr != nil {
			s.InternalError(ctx, w, syncErr)

			return
		}
	}

	settings, err := s.deps.Settings.Load(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	s.writeSettings(ctx, w, settings)
}

// @Summary     The in-app settings the shell reads
// @Description Carries the owner's display name, never the password hash or the secret. `extraction_enabled` says whether a receipt-reading rail is wired; `ai_assistance` says whether the built-in assistant has a saved OpenAI-compatible provider selected.
// @Tags        settings
// @Produce     json
// @Success     200 {object} settingsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings [get]
func (s *Server) GetSettings(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Settings.Get")
	defer endSpan()

	settings, err := s.deps.Settings.Load(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	s.writeSettings(ctx, w, settings)
}

func (s *Server) writeSettings(ctx context.Context, w http.ResponseWriter, settings entity.Settings) {
	owner, _, err := s.deps.Auth.User(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	capabilities, err := s.capabilities(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK,
		toSettingsResponse(settings, owner.Name, capabilities))
}

type settingsCapabilities struct {
	extraction bool
	assistant  bool
}

func (s *Server) capabilities(ctx context.Context) (settingsCapabilities, error) {
	extraction, err := s.extractionConfigured(ctx)
	if err != nil {
		return settingsCapabilities{}, err
	}

	assistantEnabled, err := s.assistantConfigured(ctx)
	if err != nil {
		return settingsCapabilities{}, err
	}

	return settingsCapabilities{extraction: extraction, assistant: assistantEnabled}, nil
}

func toSettingsResponse(
	settings entity.Settings,
	name string,
	capabilities settingsCapabilities,
) settingsResponse {
	return settingsResponse{
		Name:              name,
		BaseCurrency:      settings.BaseCurrency,
		Timezone:          settings.Timezone,
		ExtractionEnabled: capabilities.extraction,
		AIAssistance:      capabilities.assistant,
	}
}

type signInRequest struct {
	Password string `json:"password" validate:"required,min=1,max=200"`
}

type sessionResponse struct {
	Ref        string `json:"ref"                  pattern:"^[0-9a-f]{32}$"`
	UserAgent  string `json:"user_agent,omitempty"`
	CreatedAt  string `format:"date-time"          json:"created_at"`
	LastUsedAt string `format:"date-time"          json:"last_used_at,omitempty"`
	ExpiresAt  string `format:"date-time"          json:"expires_at"`
	RevokedAt  string `format:"date-time"          json:"revoked_at,omitempty"`
}

// @Summary     Exchange the instance password for a session cookie
// @Description The only route that mints a session. The credential is returned in an `spenicle_session` cookie — HttpOnly, `SameSite=Lax`, `Secure` when the request arrived over TLS — and never in the body, so no script can read it. The password is not stored. Repeating the call signs this device in twice; each call is its own session row.
// @Tags        auth
// @Accept      json
// @Param       body body signInRequest true "the request body"
// @Produce     json
// @Success     200 {object} sessionResponse
// @Failure     401 {object} httpx.ErrorBody "invalid_password"
// @Failure     409 {object} httpx.ErrorBody "setup_required"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     429 {object} httpx.ErrorBody "rate_limited"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/auth/sign-in [post]
func (s *Server) SignIn(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Auth.SignIn")
	defer endSpan()

	var request signInRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	finish, allowed := s.beginPasswordAttempt(w, r)
	if !allowed {
		return
	}

	session, credential, err := s.deps.Sessions.SignIn(ctx, request.Password, s.deviceOf(r))
	finish(errors.Is(err, entity.ErrPasswordMismatch))

	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	SetSessionCookie(w, r, credential)
	httpx.WriteJSON(w, http.StatusOK, toSessionResponse(session))
}

// @Summary     Sign this device out
// @Description Revokes the session behind the cookie and clears it. Public on purpose: a client holding a stale cookie must be able to clear it without first proving it still works.
// @Tags        auth
// @Success     204
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/auth/sign-out [post]
func (s *Server) SignOut(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Auth.SignOut")
	defer endSpan()

	if cookie, err := r.Cookie(auth.CookieName); err == nil {
		verification, verifyErr := s.deps.Sessions.Verify(ctx, cookie.Value)
		if verifyErr != nil {
			s.writeClassified(ctx, w, verifyErr)

			return
		}

		if verification.Found {
			if _, revokeErr := s.deps.Sessions.Revoke(ctx, verification.Session.Ref); revokeErr != nil {
				s.writeClassified(ctx, w, revokeErr)

				return
			}
		}
	}

	clearSessionCookie(w, r)
	w.WriteHeader(http.StatusNoContent)
}

// @Summary     Every device signed in to this instance
// @Description Newest first, revoked rows included: a sign-out stamps `revoked_at` and keeps the row for the journal.
// @Tags        sessions
// @Produce     json
// @Param       cursor query string false "return sessions after this ref"
// @Param       limit query int false "max 200, default 50"
// @Success     200 {object} object{sessions=[]sessionResponse,meta=list.Meta}
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/sessions [get]
func (s *Server) ListSessions(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Sessions.List")
	defer endSpan()

	query, ok := bindQueryOrFail[pageQuery](w, r)
	if !ok {
		return
	}

	stored, err := s.deps.Sessions.List(ctx, entity.SessionFilter{
		Cursor: query.Cursor,
		Limit:  list.ClampLimit(query.Limit),
	})
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	rows := make([]sessionResponse, 0, len(stored))

	for _, session := range stored {
		rows = append(rows, toSessionResponse(session))
	}

	page, meta := list.Paginate(rows, list.ClampLimit(query.Limit),
		func(row sessionResponse) string { return row.Ref })
	list.Write(w, "sessions", page, meta)
}

// @Summary     Sign one device out
// @Description Revoking your own session is how a client signs out everywhere it is not: the cookie stops verifying on the next request.
// @Tags        sessions
// @Produce     json
// @Param       ref path string true "session ref"
// @Success     200 {object} sessionResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/sessions/{ref}/revoke [post]
func (s *Server) RevokeSession(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Sessions.Revoke")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	session, err := s.deps.Sessions.Revoke(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toSessionResponse(session))
}

func toSessionResponse(session entity.Session) sessionResponse {
	out := sessionResponse{
		Ref:       session.Ref,
		UserAgent: session.UserAgent,
		CreatedAt: session.CreatedAt.Format(constant.TimestampLayout),
		ExpiresAt: session.ExpiresAt.Format(constant.TimestampLayout),
	}

	if session.LastUsedAt != nil {
		out.LastUsedAt = session.LastUsedAt.Format(constant.TimestampLayout)
	}

	if session.RevokedAt != nil {
		out.RevokedAt = session.RevokedAt.Format(constant.TimestampLayout)
	}

	return out
}

func databaseSlug(r *http.Request) string {
	if cookie, err := r.Cookie(DatabaseCookieName); err == nil {
		if slug := strings.ToLower(strings.TrimSpace(cookie.Value)); slug != "" {
			return slug
		}
	}

	return defaultDatabase
}

func (s *Server) clientIP(r *http.Request) string {
	if s.ipResolver != nil {
		return s.ipResolver.ClientIP(r)
	}

	return httpx.RemoteIP(r)
}

func (s *Server) deviceOf(r *http.Request) auth.Device {
	return auth.Device{UserAgent: r.UserAgent(), IP: s.clientIP(r)}
}

func SetSessionCookie(w http.ResponseWriter, r *http.Request, credential string) {
	http.SetCookie(w, &http.Cookie{
		Name:     auth.CookieName,
		Value:    credential,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   secureRequest(r),
		MaxAge:   int(auth.SessionTTL.Seconds()),
		Expires:  time.Now().Add(auth.SessionTTL),
	})
}

func clearSessionCookie(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     auth.CookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   secureRequest(r),
		MaxAge:   -1,
	})
}

// secureRequest answers whether the client reached this instance over TLS, directly
// or through the reverse proxy a self-hoster puts in front of it. Marking the cookie
// Secure on a plain-HTTP LAN instance would make it unreadable and lock them out.
func secureRequest(r *http.Request) bool {
	return r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}
