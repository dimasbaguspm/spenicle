package snaptojson_test

import (
	"errors"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"go.opentelemetry.io/otel"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"
	"go.opentelemetry.io/otel/sdk/trace/tracetest"

	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/snaptojson"
)

const (
	testSchemaID = "0123456789abcdef0123456789abcdef"
	testJobID    = "fedcba9876543210fedcba9876543210"
)

type captured struct {
	apiKey   string
	fileName string
	fileBody string
	schemaID string
	jobID    string
}

func newServer(t *testing.T, status int, body string) (*httptest.Server, *captured) {
	t.Helper()

	seen := &captured{}

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen.apiKey = r.Header.Get("Authorization")

		mediaType, params, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if err != nil || mediaType != "multipart/form-data" {
			t.Errorf("content type = %q, want multipart/form-data", r.Header.Get("Content-Type"))
		}

		reader := multipart.NewReader(r.Body, params["boundary"])
		for {
			part, partErr := reader.NextPart()
			if errors.Is(partErr, io.EOF) {
				break
			}

			if partErr != nil {
				t.Errorf("read part: %v", partErr)

				break
			}

			payload, _ := io.ReadAll(part)

			switch part.FormName() {
			case "file":
				seen.fileName = part.FileName()
				seen.fileBody = string(payload)
			case "schema_id":
				seen.schemaID = string(payload)
			case "job_id":
				seen.jobID = string(payload)
			}
		}

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
	}))

	t.Cleanup(server.Close)

	return server, seen
}

//nolint:cyclop // one submit request asserts auth, form fields, report and data together
func TestSubmitSendsSchemaAndFileWithRawAuthAndUnifies(t *testing.T) {
	server, seen := newServer(t, http.StatusOK, `{
		"job_id":"`+testJobID+`",
		"status":"COMPLETED",
		"kind":"schema",
		"schema":{"key":"default","preset_code":null,"schema_id":"`+testSchemaID+`","version":1},
		"result":{"data":{"total":"25000"},"pages":null,"valid":true,"violations":[]},
		"error":null,
		"usage":{"cached":false,"prompt_tokens":10,"completion_tokens":5,"total_tokens":15},
		"activity":{"attempts":1,"provider":"openai","model":"fake"},
		"poll_interval_seconds":5,
		"created_at":"2026-12-22T00:00:00Z",
		"updated_at":"2026-12-22T00:00:01Z"
	}`)

	rail, err := snaptojson.New(server.URL, "s2j_project_key", testSchemaID, 5*time.Second, 0)
	if err != nil {
		t.Fatalf("new: %v", err)
	}

	if rail.Rail() != "snaptojson" {
		t.Fatalf("rail = %q", rail.Rail())
	}

	report, err := rail.Submit(t.Context(), extraction.Artifact{
		Filename:    "receipt.jpg",
		ContentType: "image/jpeg",
		Bytes:       []byte("jpeg bytes"),
	})
	if err != nil {
		t.Fatalf("submit: %v", err)
	}

	if seen.apiKey != "s2j_project_key" {
		t.Fatalf("authorization = %q, want the raw key with no Bearer prefix", seen.apiKey)
	}

	if seen.schemaID != testSchemaID {
		t.Fatalf("schema_id = %q, want %q", seen.schemaID, testSchemaID)
	}

	if seen.fileName != "receipt.jpg" || seen.fileBody != "jpeg bytes" {
		t.Fatalf("file part = %q / %q", seen.fileName, seen.fileBody)
	}

	if report.Rail != "snaptojson" || report.Status != extraction.StatusCompleted {
		t.Fatalf("report = %+v", report)
	}

	if report.JobRef != testJobID {
		t.Fatalf("job ref = %q, want job_id %q", report.JobRef, testJobID)
	}

	if !report.Valid {
		t.Fatal("a valid vendor result must stay valid after unification")
	}

	if got := string(report.Data); got != `{"total":"25000"}` {
		t.Fatalf("data = %s", got)
	}
}

func TestSubmitReturnsARunningReport(t *testing.T) {
	server, seen := newServer(t, http.StatusAccepted, `{
		"job_id":"`+testJobID+`",
		"status":"EXECUTING",
		"kind":"schema",
		"schema":{"key":"default","preset_code":null,"schema_id":"`+testSchemaID+`","version":1},
		"result":null,
		"error":null
	}`)

	rail, _ := snaptojson.New(server.URL, "s2j_project_key", testSchemaID, 5*time.Second, 0)

	report, err := rail.Submit(t.Context(), extraction.Artifact{Bytes: []byte("x")})
	if err != nil {
		t.Fatalf("202 is not an error: %v", err)
	}

	if report.Status != extraction.StatusRunning || report.JobRef != testJobID {
		t.Fatalf("report = %+v", report)
	}

	if seen.schemaID != testSchemaID || seen.fileName != "artifact" {
		t.Fatalf("submit form = schema_id=%q file=%q", seen.schemaID, seen.fileName)
	}
}

func TestPollPostsOnlyJobIDAndKeepsViolations(t *testing.T) {
	server, seen := newServer(t, http.StatusOK, `{
		"job_id":"`+testJobID+`",
		"status":"COMPLETED",
		"result":{"data":{},"pages":null,"valid":false,
			"violations":[{"pointer":"/total","error":"required"}]},
		"error":null
	}`)

	rail, _ := snaptojson.New(server.URL, "k", testSchemaID, 5*time.Second, 0)

	report, err := rail.Poll(t.Context(), testJobID)
	if err != nil {
		t.Fatalf("poll: %v", err)
	}

	if seen.jobID != testJobID || seen.schemaID != "" || seen.fileName != "" {
		t.Fatalf("read-back must send job_id only, got job_id=%q schema_id=%q file=%q",
			seen.jobID, seen.schemaID, seen.fileName)
	}

	if report.Valid || len(report.Violations) != 1 || report.Violations[0].Pointer != "/total" {
		t.Fatalf("violations = %+v", report)
	}
}

func TestUnifiesAFailedJobError(t *testing.T) {
	server, _ := newServer(t, http.StatusOK, `{
		"job_id":"`+testJobID+`",
		"status":"FAILED",
		"error":{"code":"provider_error","message":"the model refused the document"}
	}`)

	rail, _ := snaptojson.New(server.URL, "k", testSchemaID, 5*time.Second, 0)

	report, err := rail.Poll(t.Context(), testJobID)
	if err != nil {
		t.Fatalf("poll: %v", err)
	}

	if report.Status != extraction.StatusFailed {
		t.Fatalf("status = %q, want failed", report.Status)
	}

	if report.Error != "provider_error: the model refused the document" {
		t.Fatalf("error = %q", report.Error)
	}
}

func TestErrorsCarryTheEnvelope(t *testing.T) {
	cases := map[int]string{
		401: "invalid_credential",
		402: "insufficient_credits",
		404: "schema_not_found",
		413: "image_too_large",
		415: "input_unsupported",
		422: "invalid_body",
		500: "internal_error",
		503: "no_eligible_model",
	}

	for status, code := range cases {
		t.Run(code, func(t *testing.T) {
			server, _ := newServer(t, status, `{"error":{"code":"`+code+`","message":"nope"}}`)

			rail, _ := snaptojson.New(server.URL, "k", testSchemaID, 5*time.Second, 0)

			_, err := rail.Submit(t.Context(), extraction.Artifact{Bytes: []byte("x")})

			var apiErr *snaptojson.APIError
			if !errors.As(err, &apiErr) {
				t.Fatalf("err = %v, want *APIError", err)
			}

			if apiErr.Code != code || apiErr.Status != status {
				t.Fatalf("error = %+v, want %d %s", apiErr, status, code)
			}
		})
	}
}

func TestNewRefusesAnEmptyKeyOrSchemaID(t *testing.T) {
	if _, err := snaptojson.New("https://example.test", "", testSchemaID, time.Second, 0); err == nil {
		t.Fatal("an empty key must fail: the vendor has no anonymous mode")
	}

	if _, err := snaptojson.New("https://example.test", "k", "", time.Second, 0); err == nil {
		t.Fatal("an empty schema_id must fail: the partner route requires one")
	}
}

func TestPostingAndPollingUseDistinctSpans(t *testing.T) {
	server, _ := newServer(t, http.StatusOK, `{"job_id":"`+testJobID+`","status":"COMPLETED"}`)

	recorder := tracetest.NewSpanRecorder()
	provider := sdktrace.NewTracerProvider(sdktrace.WithSpanProcessor(recorder))

	previous := otel.GetTracerProvider()

	otel.SetTracerProvider(provider)
	t.Cleanup(func() { otel.SetTracerProvider(previous) })

	rail, _ := snaptojson.New(server.URL, "k", testSchemaID, 5*time.Second, 0)

	if _, err := rail.Submit(t.Context(), extraction.Artifact{Bytes: []byte("x")}); err != nil {
		t.Fatalf("submit: %v", err)
	}

	if _, err := rail.Poll(t.Context(), testJobID); err != nil {
		t.Fatalf("poll: %v", err)
	}

	seen := map[string]bool{}
	for _, ended := range recorder.Ended() {
		seen[ended.Name()] = true
	}

	for _, want := range []string{"Repository.Snaptojson.Posting", "Repository.Snaptojson.Polling"} {
		if !seen[want] {
			t.Fatalf("span %q missing; got %v", want, seen)
		}
	}
}
