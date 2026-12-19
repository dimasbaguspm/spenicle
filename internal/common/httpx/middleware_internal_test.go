package httpx

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCORS(t *testing.T) {
	const host = "ledger.example.com"

	tests := []struct {
		name          string
		origin        string
		method        string
		wantStatus    int
		wantOrigin    string
		wantNextCalls int
	}{
		{
			name:       "preflight from this host is allowed",
			origin:     "https://" + host,
			method:     http.MethodOptions,
			wantStatus: http.StatusNoContent,
			wantOrigin: "https://" + host,
		},
		{
			name:          "actual request from this host reaches the handler",
			origin:        "http://" + host,
			method:        http.MethodGet,
			wantStatus:    http.StatusOK,
			wantOrigin:    "http://" + host,
			wantNextCalls: 1,
		},
		{
			name:       "another host is refused",
			origin:     "https://evil.example.com",
			method:     http.MethodOptions,
			wantStatus: http.StatusNoContent,
		},
		{
			name:       "a sandboxed origin is refused",
			origin:     "null",
			method:     http.MethodOptions,
			wantStatus: http.StatusNoContent,
		},
		{
			name:       "origin with a path is refused",
			origin:     "https://" + host + "/path",
			method:     http.MethodOptions,
			wantStatus: http.StatusNoContent,
		},
		{
			name:          "request without an origin is unchanged",
			method:        http.MethodGet,
			wantStatus:    http.StatusOK,
			wantNextCalls: 1,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			calls := 0
			next := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				calls++
				w.WriteHeader(http.StatusOK)
			})
			request := httptest.NewRequestWithContext(t.Context(), tc.method, "/healthz", nil)
			request.Host = host

			if tc.origin != "" {
				request.Header.Set("Origin", tc.origin)
			}

			recorder := httptest.NewRecorder()
			CORS()(next).ServeHTTP(recorder, request)

			if recorder.Code != tc.wantStatus {
				t.Fatalf("status is %d, want %d", recorder.Code, tc.wantStatus)
			}
			if calls != tc.wantNextCalls {
				t.Fatalf("next called %d times, want %d", calls, tc.wantNextCalls)
			}
			if got := recorder.Header().Get("Access-Control-Allow-Origin"); got != tc.wantOrigin {
				t.Fatalf("allow-origin is %q, want %q", got, tc.wantOrigin)
			}
			if tc.wantOrigin != "" {
				assertCORSHeaders(t, recorder.Header())
			}
		})
	}
}

func assertCORSHeaders(t *testing.T, headers http.Header) {
	t.Helper()

	if got := headers.Get("Vary"); got != "Origin" {
		t.Errorf("vary is %q, want Origin", got)
	}
	if got := headers.Get("Access-Control-Allow-Methods"); got != "GET, POST, PATCH, OPTIONS" {
		t.Errorf("allow-methods is %q", got)
	}
	if got := headers.Get("Access-Control-Allow-Headers"); got != "Authorization, Content-Type" {
		t.Errorf("allow-headers is %q", got)
	}
	if got := headers.Get("Access-Control-Expose-Headers"); got != "Content-Disposition, X-Request-Id" {
		t.Errorf("expose-headers is %q", got)
	}
	if got := headers.Get("Access-Control-Max-Age"); got != "600" {
		t.Errorf("max-age is %q", got)
	}
}

func TestCORSRefusesCrossOriginUnsafeRequests(t *testing.T) {
	const host = "ledger.example.com"

	for _, method := range []string{http.MethodPost, http.MethodPatch, http.MethodDelete} {
		t.Run(method, func(t *testing.T) {
			calls := 0
			next := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				calls++
				w.WriteHeader(http.StatusOK)
			})

			request := httptest.NewRequestWithContext(t.Context(), method, "/api/entries", http.NoBody)
			request.Host = host
			request.Header.Set("Origin", "https://evil.example.com")
			recorder := httptest.NewRecorder()

			CORS()(next).ServeHTTP(recorder, request)

			if recorder.Code != http.StatusForbidden {
				t.Fatalf("status = %d, want 403", recorder.Code)
			}
			if calls != 0 {
				t.Fatalf("next called %d times, want 0", calls)
			}
		})
	}
}

func TestSecurityHeaders(t *testing.T) {
	next := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	recorder := httptest.NewRecorder()
	request := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/healthz", http.NoBody)

	SecurityHeaders()(next).ServeHTTP(recorder, request)

	want := map[string]string{
		"X-Content-Type-Options":  "nosniff",
		"Referrer-Policy":         "no-referrer",
		"X-Frame-Options":         "DENY",
		"Content-Security-Policy": "frame-ancestors 'none'",
		"Permissions-Policy":      "camera=(self), microphone=(self), geolocation=(self)",
	}
	for header, value := range want {
		if got := recorder.Header().Get(header); got != value {
			t.Errorf("%s = %q, want %q", header, got, value)
		}
	}
}
