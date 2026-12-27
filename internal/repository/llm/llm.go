// Package llm is the OpenAI-compatible chat-completions client shared by every
// feature that talks to a compatible provider.
package llm

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

const (
	maxErrorBody     = 64 << 10
	maxResponseBytes = 10 << 20
)

var ErrNotConfigured = errors.New("openai-compatible client is not configured")

type Client struct {
	label    string
	endpoint string
	apiKey   string
	model    string
	http     *http.Client
}

func New(label, endpoint, apiKey, model string, timeout time.Duration) (*Client, error) {
	if strings.TrimSpace(apiKey) == "" {
		return nil, ErrNotConfigured
	}

	if strings.TrimSpace(endpoint) == "" {
		return nil, errors.New("openai-compatible endpoint is required")
	}

	if strings.TrimSpace(model) == "" {
		return nil, errors.New("openai-compatible model is required")
	}

	return &Client{
		label:    label,
		endpoint: endpoint,
		apiKey:   apiKey,
		model:    model,
		http:     &http.Client{Timeout: timeout, Transport: otelhttp.NewTransport(http.DefaultTransport)},
	}, nil
}

func (c *Client) Model() string { return c.model }

type Message struct {
	Role    string `json:"role"`
	Content any    `json:"content"`
}

type TextPart struct {
	Type string `json:"type"`
	Text string `json:"text"`
}

type ImagePart struct {
	Type     string   `json:"type"`
	ImageURL ImageURL `json:"image_url"`
}

type ImageURL struct {
	URL string `json:"url"`
}

type ResponseFormat struct {
	Type string `json:"type"`
}

type Request struct {
	Messages       []Message
	ResponseFormat *ResponseFormat
}

type Response struct {
	Content string
}

type chatRequest struct {
	Model          string          `json:"model"`
	Messages       []Message       `json:"messages"`
	ResponseFormat *ResponseFormat `json:"response_format,omitempty"`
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

func (c *Client) Chat(ctx context.Context, request Request) (Response, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.LLM.Chat")
	defer endSpan()

	body, err := json.Marshal(chatRequest{
		Model:          c.model,
		Messages:       request.Messages,
		ResponseFormat: request.ResponseFormat,
	})
	if err != nil {
		return Response{}, fmt.Errorf("%s: encode request: %w", c.label, err)
	}

	raw, err := c.post(ctx, body)
	if err != nil {
		return Response{}, err
	}

	return Response{Content: raw}, nil
}

func (c *Client) post(ctx context.Context, body []byte) (string, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(body))
	if err != nil {
		return "", fmt.Errorf("%s: request: %w", c.label, err)
	}

	request.Header.Set("Authorization", "Bearer "+c.apiKey)
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Accept", "application/json")

	response, err := c.http.Do(request)
	if err != nil {
		return "", fmt.Errorf("%s: call: %w", c.label, err)
	}

	defer func() { _ = response.Body.Close() }()

	raw, err := io.ReadAll(io.LimitReader(response.Body, maxResponseBytes))
	if err != nil {
		return "", fmt.Errorf("%s: read body: %w", c.label, err)
	}

	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		message := errorMessage(raw)

		return "", fmt.Errorf("%s: %d: %s", c.label, response.StatusCode, message)
	}

	var decoded chatResponse
	if err := json.Unmarshal(raw, &decoded); err != nil {
		return "", fmt.Errorf("%s: decode response: %w", c.label, err)
	}

	if decoded.Error != nil && decoded.Error.Message != "" {
		return "", fmt.Errorf("%s: %s", c.label, decoded.Error.Message)
	}

	if len(decoded.Choices) == 0 {
		return "", fmt.Errorf("%s: response has no choices", c.label)
	}

	return decoded.Choices[0].Message.Content, nil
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
