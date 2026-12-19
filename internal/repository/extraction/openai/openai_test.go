package openai_test

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/openai"
)

func TestSubmitSendsTheDocumentAndReturnsAValidatedReport(t *testing.T) {
	var (
		gotAuth string
		gotBody map[string]any
	)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &gotBody)

		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"{\"merchant\":\"KOPI\",\"occurred_on\":\"2026-11-29\",\"currency\":\"IDR\",\"total\":\"25000\"}"}}]}`))
	}))
	t.Cleanup(server.Close)

	client, err := openai.New("openai", server.URL, "secret-key", "gpt-4o-mini", 5*time.Second, 0)
	if err != nil {
		t.Fatalf("new: %v", err)
	}

	if client.Rail() != "openai" || client.Model() != "gpt-4o-mini" {
		t.Fatalf("rail/model = %q/%q", client.Rail(), client.Model())
	}

	report, err := client.Submit(context.Background(), extraction.Artifact{
		Filename:    "receipt.png",
		ContentType: "image/png",
		Bytes:       []byte("png-bytes"),
	})
	if err != nil {
		t.Fatalf("submit error = %v", err)
	}

	if gotAuth != "Bearer secret-key" {
		t.Fatalf("authorization = %q", gotAuth)
	}

	if gotBody["model"] != "gpt-4o-mini" {
		t.Fatalf("model body = %v", gotBody["model"])
	}

	if report.Status != extraction.StatusCompleted || !report.Valid || report.Rail != "openai" {
		t.Fatalf("report = %+v", report)
	}

	if report.Model != "gpt-4o-mini" || !strings.Contains(string(report.Data), "KOPI") {
		t.Fatalf("data = %s model = %q", report.Data, report.Model)
	}
}

func TestSubmitReportsViolationsInsteadOfDroppingTheAnswer(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"{\"merchant\":\"KOPI\",\"total\":\"25.00\"}"}}]}`))
	}))
	t.Cleanup(server.Close)

	client, err := openai.New("openrouter", server.URL, "key", "model", 5*time.Second, 0)
	if err != nil {
		t.Fatalf("new: %v", err)
	}

	report, err := client.Submit(context.Background(), extraction.Artifact{
		Filename: "notes.txt", ContentType: "text/plain", Bytes: []byte("Kopi 25.00"),
	})
	if err != nil {
		t.Fatalf("submit: %v", err)
	}

	if report.Status != extraction.StatusCompleted || report.Valid || len(report.Violations) == 0 {
		t.Fatalf("report = %+v, want completed with violations", report)
	}
}

func TestSubmitFailsCleanlyOnANonJSONAnswer(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"I cannot read this."}}]}`))
	}))
	t.Cleanup(server.Close)

	client, _ := openai.New("openai", server.URL, "key", "model", 5*time.Second, 0)

	report, err := client.Submit(context.Background(), extraction.Artifact{
		ContentType: "image/png", Bytes: []byte("x"),
	})
	if err != nil || report.Status != extraction.StatusFailed || report.Error == "" {
		t.Fatalf("report = %+v err = %v, want failed report", report, err)
	}
}

func TestSubmitErrorsOnVendorFailureAndUnsupportedMedia(t *testing.T) {
	tests := []struct {
		name        string
		contentType string
		status      int
		body        string
		wantContain string
	}{
		{
			name: "vendor refuses the key", contentType: "image/png",
			status: http.StatusUnauthorized, body: `{"error":{"message":"bad key"}}`,
			wantContain: "bad key",
		},
		{
			name: "pdf is not supported by this adapter", contentType: "application/pdf",
			status: http.StatusOK, body: `{}`,
			wantContain: "not supported",
		},
		{
			name: "empty content type", contentType: "",
			status: http.StatusOK, body: `{}`,
			wantContain: "not supported",
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(testCase.status)
				_, _ = w.Write([]byte(testCase.body))
			}))
			t.Cleanup(server.Close)

			client, _ := openai.New("openai", server.URL, "key", "model", 5*time.Second, 0)

			_, err := client.Submit(context.Background(), extraction.Artifact{
				ContentType: testCase.contentType, Bytes: []byte("x"),
			})
			if err == nil || !strings.Contains(err.Error(), testCase.wantContain) {
				t.Fatalf("error = %v, want %q", err, testCase.wantContain)
			}
		})
	}
}

func TestSubmitRefusesOversizeArtifactsAndPollIsUnsupported(t *testing.T) {
	client, err := openai.New("openai", "https://example.test", "key", "model", time.Second, 4)
	if err != nil {
		t.Fatalf("new: %v", err)
	}

	if _, submitErr := client.Submit(context.Background(), extraction.Artifact{
		ContentType: "text/plain", Bytes: []byte("12345"),
	}); submitErr == nil {
		t.Fatal("oversize artifact must be refused before the call")
	}

	if _, pollErr := client.Poll(context.Background(), "job"); !errors.Is(pollErr, extraction.ErrNoPolling) {
		t.Fatalf("poll error = %v, want ErrNoPolling", pollErr)
	}
}

func TestNewRefusesMissingConfiguration(t *testing.T) {
	tests := []struct {
		name             string
		endpoint, key, m string
	}{
		{name: "missing key", endpoint: "https://example.test", m: "model"},
		{name: "missing endpoint", key: "key", m: "model"},
		{name: "missing model", endpoint: "https://example.test", key: "key"},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			if _, err := openai.New("openai", testCase.endpoint, testCase.key, testCase.m, time.Second, 0); err == nil {
				t.Fatal("expected a configuration error")
			}
		})
	}
}
