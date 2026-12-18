package handlers

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/repository/iconstore"
)

func TestDetectIcon(t *testing.T) {
	tests := []struct {
		name   string
		data   []byte
		want   string
		wantOK bool
	}{
		{name: "png", data: []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0}, want: "image/png", wantOK: true},
		{name: "gif", data: []byte("GIF89a......"), want: "image/gif", wantOK: true},
		{name: "webp", data: []byte("RIFF1234WEBP"), want: "image/webp", wantOK: true},
		{name: "clean svg", data: []byte(`<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>`), want: "image/svg+xml", wantOK: true},
		{name: "scripted svg", data: []byte(`<svg><script>alert(1)</script></svg>`), wantOK: false},
		{name: "external svg href", data: []byte(`<svg><image href="https://example.com/a.png"/></svg>`), wantOK: false},
		{name: "plain text", data: []byte("hello"), wantOK: false},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			got, ok := detectIcon(testCase.data)
			if ok != testCase.wantOK || got != testCase.want {
				t.Fatalf("detectIcon = %q, %v; want %q, %v", got, ok, testCase.want, testCase.wantOK)
			}
		})
	}
}

func TestNormalizeMetadata(t *testing.T) {
	tests := []struct {
		name    string
		raw     string
		want    string
		wantErr bool
	}{
		{name: "keeps an arbitrary object compacted", raw: ` { "appearance" : { "color" : "#B23A3F" }, "x": [1, 2] } `, want: `{"appearance":{"color":"#B23A3F"},"x":[1,2]}`},
		{name: "null and empty object mean nothing stored", raw: `null`, want: ""},
		{name: "empty object", raw: `{}`, want: ""},
		{name: "array is refused", raw: `[1,2]`, wantErr: true},
		{name: "scalar is refused", raw: `"x"`, wantErr: true},
		{name: "oversized object is refused", raw: `{"x":"` + strings.Repeat("x", maxMetadataBytes) + `"}`, wantErr: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			got, err := normalizeMetadata(json.RawMessage(testCase.raw))
			if (err != nil) != testCase.wantErr || got != testCase.want {
				t.Fatalf("normalizeMetadata = %q, %v; want %q, err=%v", got, err, testCase.want, testCase.wantErr)
			}
		})
	}
}

func TestIconStoreRoundTrip(t *testing.T) {
	store, err := iconstore.New(filepath.Join(t.TempDir(), "icons"))
	if err != nil {
		t.Fatal(err)
	}

	ref := "a27a951e8428f333a866060ce700358c4d8e8d31c2931ec0c4a89756c0ef5ac0"
	data := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}
	if putErr := store.Put(t.Context(), ref, data); putErr != nil {
		t.Fatal(putErr)
	}

	got, err := store.Open(t.Context(), ref)
	if err != nil || !bytes.Equal(got, data) {
		t.Fatalf("open = %v, %v", got, err)
	}

	if _, err := store.Open(t.Context(), "0000000000000000000000000000000000000000000000000000000000000000"); err == nil {
		t.Fatal("missing icon opened")
	}
}

func TestValidateIconURL(t *testing.T) {
	tests := []struct {
		name    string
		raw     string
		want    string
		wantErr bool
	}{
		{name: "https", raw: "https://example.com/icon.png", want: "https://example.com/icon.png"},
		{name: "http trims", raw: " http://example.com/a.svg ", want: "http://example.com/a.svg"},
		{name: "ftp refused", raw: "ftp://example.com/icon.png", wantErr: true},
		{name: "relative refused", raw: "/icon.png", wantErr: true},
		{name: "credentials refused", raw: "https://u:p@example.com/icon.png", wantErr: true},
		{name: "empty refused", raw: "   ", wantErr: true},
		{name: "too long refused", raw: "https://example.com/" + strings.Repeat("a", iconFetchMaxURLLength), wantErr: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			got, err := validateIconURL(testCase.raw)
			if (err != nil) != testCase.wantErr || got != testCase.want {
				t.Fatalf("validateIconURL = %q, %v; want %q, err=%v", got, err, testCase.want, testCase.wantErr)
			}
		})
	}
}

func TestPublicIconAddr(t *testing.T) {
	tests := []struct {
		name string
		addr string
		want bool
	}{
		{name: "public ipv4", addr: "8.8.8.8", want: true},
		{name: "public ipv6", addr: "2606:4700:4700::1111", want: true},
		{name: "loopback", addr: "127.0.0.1", want: false},
		{name: "mapped loopback", addr: "::ffff:127.0.0.1", want: false},
		{name: "private", addr: "192.168.1.10", want: false},
		{name: "link local metadata", addr: "169.254.169.254", want: false},
		{name: "carrier nat", addr: "100.64.0.1", want: false},
		{name: "unspecified", addr: "0.0.0.0", want: false},
		{name: "multicast", addr: "224.0.0.1", want: false},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			addr, err := netip.ParseAddr(testCase.addr)
			if err != nil {
				t.Fatal(err)
			}

			if got := publicIconAddr(addr); got != testCase.want {
				t.Fatalf("publicIconAddr(%s) = %v, want %v", testCase.addr, got, testCase.want)
			}
		})
	}
}

func TestFetchIconBytes(t *testing.T) {
	tests := []struct {
		name    string
		status  int
		body    []byte
		limit   int64
		want    []byte
		wantErr error
	}{
		{name: "ok", status: http.StatusOK, body: []byte("icon"), limit: 8, want: []byte("icon")},
		{name: "too large", status: http.StatusOK, body: []byte("12345"), limit: 4, wantErr: errIconTooLarge},
		{name: "empty", status: http.StatusOK, body: nil, limit: 8, wantErr: errIconFetch},
		{name: "not found", status: http.StatusNotFound, body: []byte("missing"), limit: 8, wantErr: errIconFetch},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(testCase.status)
				_, _ = w.Write(testCase.body)
			}))
			defer server.Close()

			got, err := fetchIconBytes(t.Context(), server.Client(), server.URL+"/icon.png", testCase.limit)
			if testCase.wantErr != nil {
				if !errors.Is(err, testCase.wantErr) {
					t.Fatalf("error = %v, want %v", err, testCase.wantErr)
				}

				return
			}

			if err != nil || !bytes.Equal(got, testCase.want) {
				t.Fatalf("fetch = %q, %v; want %q", got, err, testCase.want)
			}
		})
	}
}

func TestIconHTTPClientRefusesLoopback(t *testing.T) {
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		hits.Add(1)
		_, _ = w.Write([]byte("icon"))
	}))
	defer server.Close()

	_, err := fetchIconBytes(t.Context(), iconHTTPClient, server.URL+"/icon.png", 8)
	if !errors.Is(err, errIconFetch) {
		t.Fatalf("error = %v, want %v", err, errIconFetch)
	}

	if hits.Load() != 0 {
		t.Fatalf("loopback server was reached %d times", hits.Load())
	}
}
