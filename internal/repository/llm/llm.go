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
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
)

const (
	maxErrorBody     = 64 << 10
	maxResponseBytes = 10 << 20
	userAgent        = "spenicle/2.0"
	openCodeGoLabel  = "opencode_go"
)

var ErrNotConfigured = errors.New("openai-compatible client is not configured")

type Client struct {
	label     string
	endpoint  string
	apiKey    string
	model     string
	sessionID string
	http      *http.Client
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
		label:     label,
		endpoint:  endpoint,
		apiKey:    apiKey,
		model:     model,
		sessionID: uuid.New(),
		http:      &http.Client{Timeout: timeout, Transport: otelhttp.NewTransport(http.DefaultTransport)},
	}, nil
}

func (c *Client) Model() string { return c.model }

type Message struct {
	Role       string     `json:"role"`
	Content    any        `json:"content"`
	ToolCalls  []ToolCall `json:"tool_calls,omitempty"`
	ToolCallID string     `json:"tool_call_id,omitempty"`
}

type FunctionCall struct {
	Name      string `json:"name"`
	Arguments string `json:"arguments"`
}

type ToolCall struct {
	ID       string       `json:"id"`
	Type     string       `json:"type"`
	Function FunctionCall `json:"function"`
}

type FunctionDefinition struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Parameters  any    `json:"parameters"`
}

type Tool struct {
	Type     string             `json:"type"`
	Function FunctionDefinition `json:"function"`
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
	Tools          []Tool
	ResponseFormat *ResponseFormat
	SessionID      string
}

type Response struct {
	Content   string
	ToolCalls []ToolCall
}

type chatRequest struct {
	Model          string          `json:"model"`
	Messages       []Message       `json:"messages"`
	Tools          []Tool          `json:"tools,omitempty"`
	ResponseFormat *ResponseFormat `json:"response_format,omitempty"`
}

type chatResponse struct {
	Choices []struct {
		Message struct {
			Content   string     `json:"content"`
			ToolCalls []ToolCall `json:"tool_calls"`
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
		Tools:          request.Tools,
		ResponseFormat: request.ResponseFormat,
	})
	if err != nil {
		return Response{}, fmt.Errorf("%s: encode request: %w", c.label, err)
	}

	raw, err := c.post(ctx, body, request.SessionID)
	if err != nil {
		return Response{}, err
	}

	return raw, nil
}

func (c *Client) post(ctx context.Context, body []byte, sessionID string) (Response, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(body))
	if err != nil {
		return Response{}, fmt.Errorf("%s: request: %w", c.label, err)
	}

	request.Header.Set("Authorization", "Bearer "+c.apiKey)
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Accept", "application/json")
	request.Header.Set("User-Agent", userAgent)

	if c.label == openCodeGoLabel {
		if sessionID == "" {
			sessionID = c.sessionID
		}

		request.Header.Set("X-Opencode-Session", sessionID)
	}

	response, err := c.http.Do(request)
	if err != nil {
		return Response{}, fmt.Errorf("%s: call: %w", c.label, err)
	}

	defer func() { _ = response.Body.Close() }()

	raw, err := io.ReadAll(io.LimitReader(response.Body, maxResponseBytes))
	if err != nil {
		return Response{}, fmt.Errorf("%s: read body: %w", c.label, err)
	}

	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		message := errorMessage(raw)

		return Response{}, fmt.Errorf("%s: %d: %s", c.label, response.StatusCode, message)
	}

	var decoded chatResponse
	if err := json.Unmarshal(raw, &decoded); err != nil {
		return Response{}, fmt.Errorf("%s: decode response: %w", c.label, err)
	}

	if decoded.Error != nil && decoded.Error.Message != "" {
		return Response{}, fmt.Errorf("%s: %s", c.label, decoded.Error.Message)
	}

	if len(decoded.Choices) == 0 {
		return Response{}, fmt.Errorf("%s: response has no choices", c.label)
	}

	choice := decoded.Choices[0].Message

	return Response{Content: choice.Content, ToolCalls: choice.ToolCalls}, nil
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
