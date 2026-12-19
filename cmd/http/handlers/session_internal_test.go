package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/ratelimit"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
)

func TestSignInRateLimitsRepeatedFailures(t *testing.T) {
	store := newHealthStore(t)

	sealer, err := seal.New("0123456789abcdef0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	authService := auth.New(store, sealer, clock.System{})
	if _, adopted, adoptErr := authService.AdoptLegacyPassword(t.Context(),
		cheapPasswordHash(t, "Uat-password-1234")); adoptErr != nil || !adopted {
		t.Fatalf("ensure user: adopted=%v err=%v", adopted, adoptErr)
	}

	limiter := ratelimit.New(ratelimit.Config{
		Window:      time.Minute,
		MaxPerKey:   2,
		MaxGlobal:   10,
		MaxInFlight: 2,
		MaxKeys:     16,
	}, clock.System{}.Now)
	server := New(Deps{
		Sessions:        authService,
		Auth:            authService,
		PasswordLimiter: limiter,
		MaxBodyBytes:    1 << 20,
		Logger:          logging.New(telemetry.ComponentHTTP),
	})

	cases := []struct {
		name   string
		status int
		code   string
	}{
		{name: "first wrong password", status: http.StatusUnauthorized, code: "invalid_password"},
		{name: "second wrong password", status: http.StatusUnauthorized, code: "invalid_password"},
		{name: "third wrong password is rate limited", status: http.StatusTooManyRequests, code: "rate_limited"},
	}

	for index, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodPost, "/api/auth/sign-in",
				strings.NewReader(`{"password":"wrong-password-1"}`))
			request.Header.Set("Content-Type", "application/json")
			request.RemoteAddr = "203.0.113.9:1234"
			recorder := httptest.NewRecorder()

			server.SignIn(recorder, request)

			if recorder.Code != testCase.status {
				t.Fatalf("attempt %d status = %d, want %d (body %s)",
					index+1, recorder.Code, testCase.status, recorder.Body.String())
			}

			var body struct {
				Error struct {
					Code string `json:"code"`
				} `json:"error"`
			}
			if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
				t.Fatalf("decode body: %v", err)
			}
			if body.Error.Code != testCase.code {
				t.Fatalf("attempt %d code = %q, want %q", index+1, body.Error.Code, testCase.code)
			}

			if testCase.status == http.StatusTooManyRequests &&
				recorder.Header().Get("Retry-After") == "" {
				t.Fatal("rate limited response did not carry Retry-After")
			}
		})
	}
}
