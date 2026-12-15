package handlers

import (
	"bytes"
	"encoding/json"
	"path/filepath"
	"strings"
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
