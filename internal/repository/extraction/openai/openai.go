// Package openai is the OpenAI-compatible chat-completions rail: one synchronous
// vision request per document, used by the OpenAI, OpenRouter and OpenCode Go presets.
// It owns the wire format and returns the unified extraction.Report, so nothing
// upstream knows which compatible endpoint answered.
package openai

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"strings"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/draft"
)

const (
	vendorArtifactMaxBytes = 10 << 20
	maxErrorBody           = 64 << 10
	maxResponseBytes       = 10 << 20
)

var ErrNotConfigured = errors.New("openai-compatible rail is not configured")

type Client struct {
	rail     string
	endpoint string
	apiKey   string
	model    string
	http     *http.Client
	maxBytes int64
}

func New(
	rail, endpoint, apiKey, model string,
	timeout time.Duration,
	maxBytes int64,
) (*Client, error) {
	if strings.TrimSpace(apiKey) == "" {
		return nil, ErrNotConfigured
	}

	if strings.TrimSpace(endpoint) == "" {
		return nil, errors.New("openai-compatible endpoint is required")
	}

	if strings.TrimSpace(model) == "" {
		return nil, errors.New("openai-compatible model is required")
	}

	if maxBytes <= 0 || maxBytes > vendorArtifactMaxBytes {
		maxBytes = vendorArtifactMaxBytes
	}

	return &Client{
		rail:     rail,
		endpoint: endpoint,
		apiKey:   apiKey,
		model:    model,
		http:     &http.Client{Timeout: timeout, Transport: otelhttp.NewTransport(http.DefaultTransport)},
		maxBytes: maxBytes,
	}, nil
}

func (c *Client) Rail() string { return c.rail }

func (c *Client) Model() string { return c.model }

type chatMessage struct {
	Role    string `json:"role"`
	Content any    `json:"content"`
}

type textPart struct {
	Type string `json:"type"`
	Text string `json:"text"`
}

type imagePart struct {
	Type     string     `json:"type"`
	ImageURL imageValue `json:"image_url"`
}

type imageValue struct {
	URL string `json:"url"`
}

type responseFormat struct {
	Type string `json:"type"`
}

type chatRequest struct {
	Model          string          `json:"model"`
	Messages       []chatMessage   `json:"messages"`
	ResponseFormat *responseFormat `json:"response_format,omitempty"`
}

type chatResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error"`
}

func (c *Client) Submit(
	ctx context.Context,
	artifact extraction.Artifact,
) (extraction.Report, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.OpenAI.Posting")
	defer endSpan()

	if len(artifact.Bytes) == 0 {
		return extraction.Report{}, fmt.Errorf("%s: empty artifact", c.rail)
	}

	if int64(len(artifact.Bytes)) > c.maxBytes {
		return extraction.Report{}, fmt.Errorf("%s: artifact is larger than %d bytes", c.rail, c.maxBytes)
	}

	content, err := documentContent(artifact, c.rail)
	if err != nil {
		return extraction.Report{}, err
	}

	body, err := json.Marshal(chatRequest{
		Model: c.model,
		Messages: []chatMessage{
			{Role: "system", Content: draft.SystemPrompt()},
			{Role: "user", Content: content},
		},
		ResponseFormat: &responseFormat{Type: "json_object"},
	})
	if err != nil {
		return extraction.Report{}, fmt.Errorf("%s: encode request: %w", c.rail, err)
	}

	answer, err := c.post(ctx, body)
	if err != nil {
		return extraction.Report{}, err
	}

	raw, err := draft.ExtractJSON(answer)
	if err != nil {
		return extraction.Report{
			Rail:   c.rail,
			Model:  c.model,
			Status: extraction.StatusFailed,
			Error:  err.Error(),
		}, nil
	}

	valid, violations := draft.Validate(raw)

	return extraction.Report{
		Rail:       c.rail,
		Model:      c.model,
		Status:     extraction.StatusCompleted,
		Data:       raw,
		Valid:      valid,
		Violations: violations,
	}, nil
}

func (c *Client) Poll(ctx context.Context, jobRef string) (extraction.Report, error) {
	_ = ctx
	_ = jobRef

	return extraction.Report{}, extraction.ErrNoPolling
}

func (c *Client) post(ctx context.Context, body []byte) (string, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(body))
	if err != nil {
		return "", fmt.Errorf("%s: request: %w", c.rail, err)
	}

	request.Header.Set("Authorization", "Bearer "+c.apiKey)
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Accept", "application/json")

	response, err := c.http.Do(request)
	if err != nil {
		return "", fmt.Errorf("%s: call: %w", c.rail, err)
	}

	defer func() { _ = response.Body.Close() }()

	raw, err := io.ReadAll(io.LimitReader(response.Body, maxResponseBytes))
	if err != nil {
		return "", fmt.Errorf("%s: read body: %w", c.rail, err)
	}

	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		message := errorMessage(raw)

		return "", fmt.Errorf("%s: %d: %s", c.rail, response.StatusCode, message)
	}

	var decoded chatResponse
	if err := json.Unmarshal(raw, &decoded); err != nil {
		return "", fmt.Errorf("%s: decode response: %w", c.rail, err)
	}

	if decoded.Error != nil && decoded.Error.Message != "" {
		return "", fmt.Errorf("%s: %s", c.rail, decoded.Error.Message)
	}

	if len(decoded.Choices) == 0 {
		return "", fmt.Errorf("%s: response has no choices", c.rail)
	}

	return decoded.Choices[0].Message.Content, nil
}

func documentContent(artifact extraction.Artifact, rail string) ([]any, error) {
	filename := artifact.Filename
	if filename == "" {
		filename = "artifact"
	}

	mediaType, _, err := mime.ParseMediaType(artifact.ContentType)
	if err != nil || mediaType == "" {
		mediaType = "application/octet-stream"
	}

	switch {
	case strings.HasPrefix(mediaType, "image/"):
		chain := base64.StdEncoding.EncodeToString(artifact.Bytes)

		return []any{
			textPart{Type: "text", Text: "Read the attached document: " + filename},
			imagePart{
				Type:     "image_url",
				ImageURL: imageValue{URL: "data:" + mediaType + ";base64," + chain},
			},
		}, nil
	case strings.HasPrefix(mediaType, "text/"),
		mediaType == "application/json",
		mediaType == "application/xml":
		return []any{
			textPart{Type: "text", Text: "Document " + filename + ":\n" + string(artifact.Bytes)},
		}, nil
	default:
		return nil, fmt.Errorf("%s: content type %s is not supported", rail, mediaType)
	}
}

type errorEnvelope struct {
	Error   any    `json:"error"`
	Message string `json:"message"`
}

func errorMessage(raw []byte) string {
	if len(raw) > maxErrorBody {
		raw = raw[:maxErrorBody]
	}

	var envelope errorEnvelope
	if err := json.Unmarshal(raw, &envelope); err == nil {
		switch detail := envelope.Error.(type) {
		case map[string]any:
			if message, ok := detail["message"].(string); ok && message != "" {
				return message
			}
		case string:
			if detail != "" {
				return detail
			}
		}

		if envelope.Message != "" {
			return envelope.Message
		}
	}

	return strings.TrimSpace(string(raw))
}
