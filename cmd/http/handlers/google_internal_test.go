package handlers

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	googlemod "github.com/dimasbaguspm/spenicle/internal/module/google"
	oauthgoogle "github.com/dimasbaguspm/spenicle/internal/repository/oauth/google"
)

func newGoogleTokenServer(t *testing.T, sub, email string) *httptest.Server {
	t.Helper()

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		payload, err := json.Marshal(map[string]string{"sub": sub, "email": email})
		if err != nil {
			t.Errorf("marshal claims: %v", err)
		}

		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"access_token":"access","expires_in":3600,"id_token":"header.` +
			base64.RawURLEncoding.EncodeToString(payload) + `.signature"}`))
	}))
	t.Cleanup(server.Close)

	return server
}

type googleLoginFixture struct {
	server      *Server
	authService *auth.Service
	service     *googlemod.Service
	credential  string
}

func newGoogleLoginFixture(t *testing.T) googleLoginFixture {
	t.Helper()

	tokenServer := newGoogleTokenServer(t, "different-sub", "other@example.com")
	store := newHealthStore(t)

	sealer, err := seal.New("0123456789abcdef0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	ctx := t.Context()
	authService := auth.New(store, sealer, clock.System{})

	if _, _, ensureErr := authService.EnsureUser(ctx, "OldPass123!"); ensureErr != nil {
		t.Fatalf("ensure owner: %v", ensureErr)
	}

	_, credential, issueErr := authService.Issue(ctx, auth.Device{UserAgent: "test"})
	if issueErr != nil {
		t.Fatalf("issue old session: %v", issueErr)
	}

	authorizer := oauthgoogle.New(nil, "", tokenServer.URL+"/token", tokenServer.URL+"/revoke")
	service := googlemod.New(store, sealer, authorizer, clock.System{})

	if _, saveErr := service.SaveClient(ctx, "client-id-123", "client-secret-123"); saveErr != nil {
		t.Fatalf("save client: %v", saveErr)
	}

	if _, linkErr := service.SaveSignIn(ctx, entity.OAuthGrant{
		Sub: "linked-sub", Account: "owner@example.com",
	}); linkErr != nil {
		t.Fatalf("save linked account: %v", linkErr)
	}

	server := New(Deps{
		Google:   service,
		Sessions: authService,
		Auth:     authService,
		Logger:   logging.New(telemetry.ComponentHTTP),
	})

	return googleLoginFixture{
		server: server, authService: authService, service: service, credential: credential,
	}
}

func TestGoogleLoginRejectsDifferentSubjectAndClearsExistingSession(t *testing.T) {
	fixture := newGoogleLoginFixture(t)
	ctx := t.Context()

	authorization, err := fixture.service.StartSignIn(ctx, "login",
		"http://localhost:8080/api/google/callback")
	if err != nil {
		t.Fatalf("start login: %v", err)
	}

	request := httptest.NewRequest(http.MethodGet,
		"/api/google/callback?code=the-code&state="+url.QueryEscape(authorization.State),
		http.NoBody)
	request.AddCookie(&http.Cookie{Name: googleStateCookie, Value: authorization.State})
	request.AddCookie(&http.Cookie{Name: auth.CookieName, Value: fixture.credential})
	recorder := httptest.NewRecorder()

	fixture.server.CompleteGoogleCallback(recorder, request)

	if recorder.Code != http.StatusFound {
		t.Fatalf("status = %d, want 302", recorder.Code)
	}

	if location := recorder.Header().Get("Location"); location != "/?google=unlinked" {
		t.Fatalf("Location = %q, want /?google=unlinked", location)
	}

	if verification, verifyErr := fixture.authService.Verify(ctx, fixture.credential); verifyErr != nil || verification.Found {
		t.Fatalf("existing session still valid: found=%v err=%v", verification.Found, verifyErr)
	}

	for _, cookie := range recorder.Result().Cookies() {
		if cookie.Name == auth.CookieName && cookie.MaxAge < 0 && cookie.Value == "" {
			return
		}
	}

	t.Fatal("response did not clear the existing session cookie")
}
