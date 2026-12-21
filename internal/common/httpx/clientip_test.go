package httpx_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
)

func TestIPResolverUsesForwardedHeadersOnlyFromTrustedProxies(t *testing.T) {
	resolver, err := httpx.NewIPResolver([]string{"10.0.0.0/8"})
	if err != nil {
		t.Fatalf("resolver: %v", err)
	}

	cases := []struct {
		name       string
		remoteAddr string
		forwarded  string
		want       string
	}{
		{
			name:       "a direct peer is the client even with a forwarded header",
			remoteAddr: "203.0.113.5:4321",
			forwarded:  "198.51.100.1",
			want:       "203.0.113.5",
		},
		{
			name:       "a trusted proxy contributes the leftmost untrusted hop",
			remoteAddr: "10.0.0.2:4321",
			forwarded:  "198.51.100.1, 10.0.0.3",
			want:       "198.51.100.1",
		},
		{
			name:       "a spoofed prefix is ignored because the chain is read from the right",
			remoteAddr: "10.0.0.2:4321",
			forwarded:  "1.1.1.1, 198.51.100.1",
			want:       "198.51.100.1",
		},
		{
			name:       "a malformed chain falls back to the peer",
			remoteAddr: "10.0.0.2:4321",
			forwarded:  "198.51.100.1, nope",
			want:       "10.0.0.2",
		},
		{
			name:       "a trusted proxy without a header is the client",
			remoteAddr: "10.0.0.2:4321",
			want:       "10.0.0.2",
		},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodGet, "/", http.NoBody)
			request.RemoteAddr = testCase.remoteAddr

			if testCase.forwarded != "" {
				request.Header.Set("X-Forwarded-For", testCase.forwarded)
			}

			if got := resolver.ClientIP(request); got != testCase.want {
				t.Fatalf("client IP = %q, want %q", got, testCase.want)
			}
		})
	}
}
