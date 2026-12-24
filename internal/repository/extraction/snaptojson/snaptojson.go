// Package snaptojson is the SnapToJSON rail. Contract source:
// https://snaptojson.com/docs/api — one partner route, one verb:
//
//	POST {endpoint}                       submit a file, or read a job back
//	Authorization: <raw project key>      s2j_<43 base64url chars>, no Bearer prefix
//	multipart/form-data                   schema_id=<schema version ref> + file, or job_id=<job ref>
//
// Answers 200 (terminal JobResponse), 202 (still running, post the job_id back) or an
// ErrorEnvelope. This package owns that wire format and returns the unified
// extraction.Report, so nothing upstream knows the vendor's words.
package snaptojson

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"strings"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
)

const RailName = "snaptojson"

var ErrNotConfigured = errors.New("snaptojson rail is not configured")

const (
	// what the vendor accepts, and therefore the ceiling a configured limit is held to: a bigger file
	// would be stored and then refused, which is a slow upload for nothing.
	vendorArtifactMaxBytes = 10 << 20
	maxErrorBody           = 64 << 10
	// a report is one JSON object; this is a guard against a runaway body, not a product limit.
	maxReportBytes = 10 << 20
)

type APIError struct {
	Status  int    `json:"-"`
	Code    string `json:"code"`
	Message string `json:"message"`
}

func (e *APIError) Error() string {
	return fmt.Sprintf("snaptojson: %d %s: %s", e.Status, e.Code, e.Message)
}

type Client struct {
	endpoint string
	apiKey   string
	schemaID string
	http     *http.Client
	maxBytes int64
}

func New(
	endpoint, apiKey, schemaID string,
	timeout time.Duration,
	maxBytes int64,
) (*Client, error) {
	apiKey = strings.TrimSpace(apiKey)
	if apiKey == "" {
		return nil, ErrNotConfigured
	}

	schemaID = strings.TrimSpace(schemaID)
	if schemaID == "" {
		return nil, errors.New("snaptojson: schema_id is required")
	}

	if strings.TrimSpace(endpoint) == "" {
		return nil, errors.New("snaptojson endpoint is required")
	}

	return &Client{
		endpoint: endpoint,
		apiKey:   apiKey,
		schemaID: schemaID,
		http:     &http.Client{Timeout: timeout, Transport: otelhttp.NewTransport(http.DefaultTransport)},
		maxBytes: artifactCeiling(maxBytes),
	}, nil
}

/** the configured upload limit, held to what the vendor reads: the smaller of the two. */
func artifactCeiling(configured int64) int64 {
	if configured <= 0 || configured > vendorArtifactMaxBytes {
		return vendorArtifactMaxBytes
	}

	return configured
}

func (c *Client) Rail() string { return RailName }

func (c *Client) Model() string { return "" }

func (c *Client) Submit(
	ctx context.Context,
	artifact extraction.Artifact,
) (extraction.Report, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Snaptojson.Posting")
	defer endSpan()

	if len(artifact.Bytes) == 0 {
		return extraction.Report{}, errors.New("snaptojson: empty artifact")
	}

	if int64(len(artifact.Bytes)) > c.maxBytes {
		return extraction.Report{}, &APIError{
			Status: http.StatusRequestEntityTooLarge, Code: "image_too_large",
			Message: fmt.Sprintf("artifact is larger than %d bytes", c.maxBytes),
		}
	}

	filename := artifact.Filename
	if filename == "" {
		filename = "artifact"
	}

	contentType := artifact.ContentType
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	report, err := c.post(ctx, func(writer *multipart.Writer) error {
		if fieldErr := writer.WriteField("schema_id", c.schemaID); fieldErr != nil {
			return fmt.Errorf("snaptojson: schema_id field: %w", fieldErr)
		}

		part, partErr := writer.CreatePart(filePart(filename, contentType))
		if partErr != nil {
			return fmt.Errorf("snaptojson: form part: %w", partErr)
		}

		if _, partErr = part.Write(artifact.Bytes); partErr != nil {
			return fmt.Errorf("snaptojson: write part: %w", partErr)
		}

		return nil
	})
	if err != nil {
		return extraction.Report{}, err
	}

	return unify(report), nil
}

func (c *Client) Poll(ctx context.Context, jobRef string) (extraction.Report, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Snaptojson.Polling")
	defer endSpan()

	if strings.TrimSpace(jobRef) == "" {
		return extraction.Report{}, errors.New("snaptojson: job_ref is required")
	}

	report, err := c.post(ctx, func(writer *multipart.Writer) error {
		if fieldErr := writer.WriteField("job_id", jobRef); fieldErr != nil {
			return fmt.Errorf("snaptojson: job_id field: %w", fieldErr)
		}

		return nil
	})
	if err != nil {
		return extraction.Report{}, err
	}

	return unify(report), nil
}

type snapReport struct {
	JobID               string          `json:"job_id"`
	Status              string          `json:"status"`
	Kind                string          `json:"kind"`
	Schema              *snapSchema     `json:"schema"`
	Result              *snapResult     `json:"result"`
	Error               *snapError      `json:"error"`
	Usage               *snapUsage      `json:"usage"`
	Activity            json.RawMessage `json:"activity"`
	PollIntervalSeconds int             `json:"poll_interval_seconds"`
	CreatedAt           string          `json:"created_at"`
	UpdatedAt           string          `json:"updated_at"`
}

type snapSchema struct {
	Key        string  `json:"key"`
	PresetCode *string `json:"preset_code"`
	SchemaID   string  `json:"schema_id"`
	Version    int     `json:"version"`
}

type snapUsage struct {
	Cached           bool `json:"cached"`
	PromptTokens     int  `json:"prompt_tokens"`
	CompletionTokens int  `json:"completion_tokens"`
	TotalTokens      int  `json:"total_tokens"`
}

type snapError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func (e *snapError) text() string {
	switch {
	case e == nil:
		return ""
	case e.Code == "":
		return e.Message
	case e.Message == "":
		return e.Code
	default:
		return e.Code + ": " + e.Message
	}
}

type snapViolation struct {
	Pointer string `json:"pointer"`
	Error   string `json:"error"`
}

type snapResult struct {
	Data       json.RawMessage `json:"data"`
	Pages      json.RawMessage `json:"pages"`
	Valid      bool            `json:"valid"`
	Violations []snapViolation `json:"violations"`
}

func unify(report snapReport) extraction.Report {
	unified := extraction.Report{
		Rail:   RailName,
		JobRef: report.JobID,
		Error:  report.Error.text(),
	}

	switch report.Status {
	case "COMPLETED":
		unified.Status = extraction.StatusCompleted
	case "FAILED":
		unified.Status = extraction.StatusFailed
	default:
		unified.Status = extraction.StatusRunning
	}

	if report.Result != nil {
		unified.Data = report.Result.Data
		unified.Valid = report.Result.Valid

		for _, violation := range report.Result.Violations {
			unified.Violations = append(unified.Violations, extraction.Violation{
				Pointer: violation.Pointer,
				Error:   violation.Error,
			})
		}
	}

	return unified
}

func filePart(filename, contentType string) textproto.MIMEHeader {
	header := textproto.MIMEHeader{}
	header.Set("Content-Disposition", fmt.Sprintf(`form-data; name="file"; filename=%q`, filename))
	header.Set("Content-Type", contentType)

	return header
}

func (c *Client) post(
	ctx context.Context,
	build func(*multipart.Writer) error,
) (snapReport, error) {
	var body bytes.Buffer

	writer := multipart.NewWriter(&body)
	if err := build(writer); err != nil {
		return snapReport{}, err
	}

	if err := writer.Close(); err != nil {
		return snapReport{}, fmt.Errorf("snaptojson: close form: %w", err)
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, &body)
	if err != nil {
		return snapReport{}, fmt.Errorf("snaptojson: request: %w", err)
	}

	request.Header.Set("Authorization", c.apiKey)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.Header.Set("Accept", "application/json")

	response, err := c.http.Do(request)
	if err != nil {
		return snapReport{}, fmt.Errorf("snaptojson: call: %w", err)
	}

	defer func() { _ = response.Body.Close() }()

	raw, err := io.ReadAll(io.LimitReader(response.Body, maxReportBytes))
	if err != nil {
		return snapReport{}, fmt.Errorf("snaptojson: read body: %w", err)
	}

	if response.StatusCode == http.StatusOK || response.StatusCode == http.StatusAccepted {
		var report snapReport
		if err := json.Unmarshal(raw, &report); err != nil {
			return snapReport{}, fmt.Errorf("snaptojson: decode report: %w", err)
		}

		return report, nil
	}

	return snapReport{}, decodeError(response.StatusCode, raw)
}

type errorEnvelope struct {
	Error APIError `json:"error"`
}

func decodeError(status int, raw []byte) error {
	if len(raw) > maxErrorBody {
		raw = raw[:maxErrorBody]
	}

	var envelope errorEnvelope

	if err := json.Unmarshal(raw, &envelope); err != nil || envelope.Error.Code == "" {
		return &APIError{
			Status: status, Code: "unexpected_response",
			Message: strings.TrimSpace(string(raw)),
		}
	}

	envelope.Error.Status = status

	return &envelope.Error
}
