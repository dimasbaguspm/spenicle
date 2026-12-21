package middlewares_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/dimasbaguspm/spenicle/cmd/http/middlewares"
	"github.com/dimasbaguspm/spenicle/internal/common/access"
	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type identifyFixture struct {
	handler       http.Handler
	session       string
	token         string
	rootSeen      bool
	scopesSeen    []string
	nextWasCalled bool
}

func newIdentifyFixture(t *testing.T) *identifyFixture {
	t.Helper()

	db, err := sqlite.Open(t.Context(), sqlite.Config{
		Path: filepath.Join(t.TempDir(), "identify.db"),
	})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	t.Cleanup(func() { _ = db.Close() })

	if migrateErr := sqlite.Migrate(t.Context(), db); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	store := sqlite.NewStore(db)
	sealer, err := seal.New("0123456789abcdef0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	logger := logging.New(telemetry.ComponentHTTP)
	authService := auth.New(store, sealer, clock.System{})

	if _, _, ensureErr := authService.EnsureUser(t.Context(), "Uat-password-1234"); ensureErr != nil {
		t.Fatalf("ensure owner: %v", ensureErr)
	}

	_, session, issueErr := authService.Issue(t.Context(), auth.Device{UserAgent: "test"})
	if issueErr != nil {
		t.Fatalf("issue session: %v", issueErr)
	}

	tokenService := tokens.New(store, sealer, clock.System{}, logger)
	_, plain, createErr := tokenService.Create(t.Context(), tokens.CreateInput{
		Name:   "agent",
		Scopes: []string{constant.ScopeEntriesRead},
	})
	if createErr != nil {
		t.Fatalf("create token: %v", createErr)
	}

	fixture := &identifyFixture{session: session, token: plain}

	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fixture.nextWasCalled = true
		from := access.Current(r.Context())
		fixture.rootSeen = from.Root
		fixture.scopesSeen = from.Scopes
		w.WriteHeader(http.StatusOK)
	})

	fixture.handler = middlewares.Identify{
		Tokens:   tokenService,
		Sessions: authService,
		Logger:   logger,
	}.Middleware()(next)

	return fixture
}

func (f *identifyFixture) call(t *testing.T, authorize string, cookie bool) *httptest.ResponseRecorder {
	t.Helper()

	f.rootSeen = false
	f.scopesSeen = nil
	f.nextWasCalled = false

	request := httptest.NewRequest(http.MethodGet, "/api/entries", http.NoBody)
	if cookie {
		request.AddCookie(&http.Cookie{Name: auth.CookieName, Value: f.session})
	}

	if authorize != "" {
		request.Header.Set("Authorization", authorize)
	}

	recorder := httptest.NewRecorder()
	f.handler.ServeHTTP(recorder, request)

	return recorder
}

func errorCode(t *testing.T, recorder *httptest.ResponseRecorder) string {
	t.Helper()

	var body struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}

	if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode error body: %v", err)
	}

	return body.Error.Code
}

type identifyCase struct {
	name       string
	authorize  string
	cookie     bool
	wantStatus int
	wantNext   bool
	wantRoot   bool
	wantCode   string
}

func assertIdentifyOutcome(
	t *testing.T,
	fixture *identifyFixture,
	testCase identifyCase,
) {
	t.Helper()

	recorder := fixture.call(t, testCase.authorize, testCase.cookie)

	if recorder.Code != testCase.wantStatus {
		t.Fatalf("status = %d, want %d (body %s)",
			recorder.Code, testCase.wantStatus, recorder.Body)
	}

	if fixture.nextWasCalled != testCase.wantNext {
		t.Fatalf("next called = %v, want %v", fixture.nextWasCalled, testCase.wantNext)
	}

	if testCase.wantCode != "" {
		if got := errorCode(t, recorder); got != testCase.wantCode {
			t.Fatalf("code = %q, want %q", got, testCase.wantCode)
		}
	}

	if !testCase.wantNext {
		return
	}

	if fixture.rootSeen != testCase.wantRoot {
		t.Fatalf("root = %v, want %v", fixture.rootSeen, testCase.wantRoot)
	}

	if !testCase.wantRoot && (len(fixture.scopesSeen) != 1 ||
		fixture.scopesSeen[0] != constant.ScopeEntriesRead) {
		t.Fatalf("scopes = %v", fixture.scopesSeen)
	}
}

func TestIdentifyRefreshesTheSessionCookieWhenTheSessionSlides(t *testing.T) {
	fixture := newIdentifyFixture(t)

	first := fixture.call(t, "", true)
	refreshed := sessionCookie(first)
	if refreshed == nil || refreshed.Value != fixture.session || refreshed.MaxAge <= 0 {
		t.Fatalf("first verify did not refresh the session cookie: %v", first.Result().Cookies())
	}

	second := fixture.call(t, "", true)
	if again := sessionCookie(second); again != nil {
		t.Fatalf("a fresh touch must not rewrite the session cookie: %v", again)
	}
}

func sessionCookie(recorder *httptest.ResponseRecorder) *http.Cookie {
	for _, cookie := range recorder.Result().Cookies() {
		if cookie.Name == auth.CookieName {
			return cookie
		}
	}

	return nil
}

func TestIdentifyCredentialPrecedence(t *testing.T) {
	fixture := newIdentifyFixture(t)

	tests := []identifyCase{
		{
			name:       "the session reaches the guard as root",
			cookie:     true,
			wantStatus: http.StatusOK,
			wantNext:   true,
			wantRoot:   true,
		},
		{
			name:       "a valid bearer outranks the cookie",
			authorize:  "Bearer " + fixture.token,
			cookie:     true,
			wantStatus: http.StatusOK,
			wantNext:   true,
			wantRoot:   false,
		},
		{
			name:       "a malformed header is refused instead of falling back to the cookie",
			authorize:  "Basic dXNlcjpwYXNz",
			cookie:     true,
			wantStatus: http.StatusUnauthorized,
			wantCode:   "unauthorized",
		},
		{
			name:       "bearer without a token is refused",
			authorize:  "Bearer ",
			cookie:     true,
			wantStatus: http.StatusUnauthorized,
			wantCode:   "unauthorized",
		},
		{
			name:       "an unknown bearer does not fall back to the cookie",
			authorize:  "Bearer not-a-real-token",
			cookie:     true,
			wantStatus: http.StatusUnauthorized,
			wantCode:   "unauthorized",
		},
		{
			name:       "no credential is unauthorized",
			wantStatus: http.StatusUnauthorized,
			wantCode:   "unauthorized",
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			assertIdentifyOutcome(t, fixture, testCase)
		})
	}
}
