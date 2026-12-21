package handlers

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
)

const (
	DatabaseCookieName = "spenicle_db"
	defaultDatabase    = "default"
	databaseCookieTTL  = 365 * 24 * 60 * 60
)

type DatabaseStore interface {
	List(ctx context.Context) ([]string, error)
	Exists(ctx context.Context, name string) (bool, error)
	Create(ctx context.Context, name, baseCurrency, timezone string) error
	IssueSession(ctx context.Context, name string, device auth.Device) (string, error)
	SyncPassword(ctx context.Context, skipName string, hash entity.PasswordHash) error
	SyncName(ctx context.Context, skipName, name string) error
}

type createDatabaseRequest struct {
	Name         string `json:"name"          validate:"required,min=2,max=32,alphanum"`
	BaseCurrency string `json:"base_currency" validate:"required,currency"`
	Password     string `json:"password"      validate:"required,min=1,max=200"`
}

type switchDatabaseRequest struct {
	Name     string `json:"name"     validate:"required,min=2,max=32,alphanum"`
	Password string `json:"password" validate:"required,min=1,max=200"`
}

type databaseItemResponse struct {
	Name   string `json:"name"   pattern:"^[a-z0-9]{2,32}$"`
	Active bool   `json:"active"`
}

type databasesResponse struct {
	Active    string                 `json:"active"    pattern:"^[a-z0-9]{2,32}$"`
	Databases []databaseItemResponse `json:"databases"`
}

func (s *Server) activeDatabase(ctx context.Context, r *http.Request) (string, error) {
	candidate := ""
	if cookie, cookieErr := r.Cookie(DatabaseCookieName); cookieErr == nil {
		candidate = strings.ToLower(strings.TrimSpace(cookie.Value))
	}

	if candidate == "" || candidate == defaultDatabase {
		return defaultDatabase, nil
	}

	found, existsErr := s.deps.Databases.Exists(ctx, candidate)
	if existsErr != nil {
		return "", fmt.Errorf("database exists: %w", existsErr)
	}

	if !found {
		return defaultDatabase, nil
	}

	return candidate, nil
}

func (s *Server) databasesAnswer(
	ctx context.Context,
	active string,
) (databasesResponse, error) {
	names, err := s.deps.Databases.List(ctx)
	if err != nil {
		return databasesResponse{}, fmt.Errorf("list databases: %w", err)
	}

	items := make([]databaseItemResponse, 0, len(names))
	for _, name := range names {
		items = append(items, databaseItemResponse{Name: name, Active: name == active})
	}

	return databasesResponse{Active: active, Databases: items}, nil
}

// @Summary     List the databases in this instance and the active one
// @Description Root only. The default database is the existing data tree; named databases live under ./data/databases/<name>. Every named database has its own ledger, settings, files and worker, while the owner password and name are shared across all of them.
// @Tags        databases
// @Produce     json
// @Success     200 {object} databasesResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/databases [get]
func (s *Server) GetDatabases(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Databases.List")
	defer endSpan()

	active, err := s.activeDatabase(ctx, r)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	response, err := s.databasesAnswer(ctx, active)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, response)
}

// @Summary     Create a named database
// @Description Root only. Requires the owner password as confirmation, then creates an independent data tree with its own ledger, settings, files and worker, inheriting the instance owner credentials and using the selected base currency. The new database is not active until switched to.
// @Tags        databases
// @Accept      json
// @Param       body body createDatabaseRequest true "database name, base currency and owner password"
// @Produce     json
// @Success     201 {object} databasesResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody "forbidden or invalid_password"
// @Failure     409 {object} httpx.ErrorBody "database_exists"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     429 {object} httpx.ErrorBody "rate_limited"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/databases [post]
func (s *Server) CreateDatabase(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Databases.Create")
	defer endSpan()

	var request createDatabaseRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	if !s.confirmPassword(ctx, w, r, request.Password) {
		return
	}

	settings, err := s.deps.Settings.Load(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if createErr := s.deps.Databases.Create(
		ctx, request.Name, request.BaseCurrency, settings.Timezone,
	); createErr != nil {
		s.writeClassified(ctx, w, createErr)

		return
	}

	active, err := s.activeDatabase(ctx, r)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	response, answerErr := s.databasesAnswer(ctx, active)
	if answerErr != nil {
		s.writeClassified(ctx, w, answerErr)

		return
	}

	httpx.WriteJSON(w, http.StatusCreated, response)
}

// @Summary     Switch the active database for this browser
// @Description Root only. Requires the owner password as confirmation, then sets the spenicle_db cookie to a database this instance knows. Switching opens a fresh session inside the target database and revokes the old database's session, so the browser stays signed in with the shared owner password.
// @Tags        databases
// @Accept      json
// @Param       body body switchDatabaseRequest true "database name and owner password"
// @Produce     json
// @Success     200 {object} databasesResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody "forbidden or invalid_password"
// @Failure     404 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     429 {object} httpx.ErrorBody "rate_limited"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/databases/switch [post]
func (s *Server) SwitchDatabase(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Databases.Switch")
	defer endSpan()

	var request switchDatabaseRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	if !s.confirmPassword(ctx, w, r, request.Password) {
		return
	}

	target := strings.ToLower(strings.TrimSpace(request.Name))

	found, err := s.deps.Databases.Exists(ctx, target)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if !found {
		s.writeClassified(ctx, w, entity.ErrDatabaseNotFound)

		return
	}

	active, err := s.activeDatabase(ctx, r)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if target != active {
		credential, issueErr := s.deps.Databases.IssueSession(ctx, target, s.deviceOf(r))
		if issueErr != nil {
			s.writeClassified(ctx, w, issueErr)

			return
		}

		if ref := actor.Of(ctx).Ref; ref != "" {
			if _, revokeErr := s.deps.Sessions.Revoke(ctx, ref); revokeErr != nil {
				s.deps.Logger.Warn(ctx, "old session not revoked after database switch",
					slog.Any("error", revokeErr))
			}
		}

		SetSessionCookie(w, r, credential)

		active = target
	}

	setDatabaseCookie(w, r, active)

	response, err := s.databasesAnswer(ctx, active)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, response)
}

func (s *Server) confirmPassword(
	ctx context.Context,
	w http.ResponseWriter,
	r *http.Request,
	password string,
) bool {
	finish, allowed := s.beginPasswordAttempt(w, r)
	if !allowed {
		return false
	}

	_, err := s.deps.Auth.Authenticate(ctx, password)
	finish(errors.Is(err, entity.ErrPasswordMismatch))

	if err != nil {
		if errors.Is(err, entity.ErrPasswordMismatch) {
			httpx.WriteError(w, http.StatusForbidden, "invalid_password", "password does not match")

			return false
		}

		s.writeClassified(ctx, w, err)

		return false
	}

	return true
}

func setDatabaseCookie(w http.ResponseWriter, r *http.Request, name string) {
	//nolint:gosec // G124: Secure, HttpOnly and SameSite are all set from the request
	http.SetCookie(w, &http.Cookie{
		Name:     DatabaseCookieName,
		Value:    name,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   secureRequest(r),
		MaxAge:   databaseCookieTTL,
		Expires:  time.Now().Add(databaseCookieTTL * time.Second),
	})
}
