package handlers

import (
	"crypto/pbkdf2"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func databaseServerFixture(t *testing.T) (*Server, *config.Manager) {
	t.Helper()

	t.Setenv(config.EnvAppSecret, "0123456789abcdef")
	t.Setenv(config.EnvOTLPEndpoint, "")
	t.Setenv(config.EnvTimezone, "")
	t.Chdir(t.TempDir())

	manager, err := config.StartManager(t.Context(), "spenicle-test")
	if err != nil {
		t.Fatalf("start manager: %v", err)
	}

	t.Cleanup(func() {
		manager.Close(t.Context())
	})

	process := manager.DefaultProcess()

	if _, err := process.Auth.SyncPassword(t.Context(),
		cheapPasswordHash(t, "KnownPass123!")); err != nil {
		t.Fatalf("set password: %v", err)
	}

	server := New(Deps{
		Auth:         process.Auth,
		Sessions:     process.Auth,
		Databases:    manager,
		Settings:     process.Settings,
		Logger:       logging.New(telemetry.ComponentHTTP),
		MaxBodyBytes: 1 << 20,
	})

	return server, manager
}

func cheapPasswordHash(t *testing.T, password string) entity.PasswordHash {
	t.Helper()

	salt := []byte("0123456789abcdef")

	key, err := pbkdf2.Key(sha256.New, password, salt, 1, 32)
	if err != nil {
		t.Fatalf("cheap hash: %v", err)
	}

	return entity.PasswordHash("pbkdf2-sha256$1$" +
		base64.RawStdEncoding.EncodeToString(salt) + "$" +
		base64.RawStdEncoding.EncodeToString(key))
}

func postDatabaseJSON(
	t *testing.T,
	handler http.HandlerFunc,
	path, body string,
) *httptest.ResponseRecorder {
	t.Helper()

	request := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	recorder := httptest.NewRecorder()
	handler(recorder, request)

	return recorder
}

func errorCode(t *testing.T, recorder *httptest.ResponseRecorder) string {
	t.Helper()

	var payload struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}

	if err := json.Unmarshal(recorder.Body.Bytes(), &payload); err != nil {
		t.Fatalf("decode error: %v", err)
	}

	return payload.Error.Code
}

func assertErrorStatus(t *testing.T, recorder *httptest.ResponseRecorder, wantStatus int) {
	t.Helper()

	if recorder.Code != wantStatus || errorCode(t, recorder) != "invalid_password" {
		t.Fatalf("status = %d code = %q, want %d invalid_password",
			recorder.Code, errorCode(t, recorder), wantStatus)
	}
}

func assertNoSwitchCookies(t *testing.T, recorder *httptest.ResponseRecorder) {
	t.Helper()

	for _, cookie := range recorder.Result().Cookies() {
		if cookie.Name == DatabaseCookieName || cookie.Name == "spenicle_session" {
			t.Fatalf("wrong password wrote cookie %s", cookie.Name)
		}
	}
}

func assertSwitchCookies(t *testing.T, recorder *httptest.ResponseRecorder) {
	t.Helper()

	var sawDatabase, sawSession bool

	for _, cookie := range recorder.Result().Cookies() {
		if cookie.Name == DatabaseCookieName && cookie.Value == "business" {
			sawDatabase = true
		}

		if cookie.Name == "spenicle_session" && cookie.Value != "" {
			sawSession = true
		}
	}

	if !sawDatabase || !sawSession {
		t.Fatalf("switch cookies: database=%v session=%v, want both", sawDatabase, sawSession)
	}
}

func TestDatabaseMutationsRequireTheOwnerPassword(t *testing.T) {
	server, manager := databaseServerFixture(t)
	ctx := t.Context()

	refused := postDatabaseJSON(t, server.CreateDatabase, "/api/databases",
		`{"name":"business","base_currency":"EUR","password":"WrongPass123!"}`)
	assertErrorStatus(t, refused, http.StatusForbidden)

	if names, err := manager.List(ctx); err != nil || len(names) != 1 {
		t.Fatalf("database created after wrong password: names=%v err=%v", names, err)
	}

	created := postDatabaseJSON(t, server.CreateDatabase, "/api/databases",
		`{"name":"business","base_currency":"EUR","password":"KnownPass123!"}`)
	if created.Code != http.StatusCreated {
		t.Fatalf("create status = %d, want 201: %s", created.Code, created.Body.String())
	}

	refusedSwitch := postDatabaseJSON(t, server.SwitchDatabase, "/api/databases/switch",
		`{"name":"business","password":"WrongPass123!"}`)
	assertErrorStatus(t, refusedSwitch, http.StatusForbidden)
	assertNoSwitchCookies(t, refusedSwitch)

	switched := postDatabaseJSON(t, server.SwitchDatabase, "/api/databases/switch",
		`{"name":"business","password":"KnownPass123!"}`)
	if switched.Code != http.StatusOK {
		t.Fatalf("switch status = %d, want 200: %s", switched.Code, switched.Body.String())
	}

	assertSwitchCookies(t, switched)
}
