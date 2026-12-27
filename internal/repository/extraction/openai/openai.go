// Package openai is the OpenAI-compatible chat-completions rail: one synchronous
// vision request per document, used by the OpenAI, OpenRouter and OpenCode Go presets.
// It owns the wire format and returns the unified extraction.Report, so nothing
// upstream knows which compatible endpoint answered.
package openai

import (
	"context"
	"encoding/base64"
	"fmt"
	"mime"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/draft"
	"github.com/dimasbaguspm/spenicle/internal/repository/llm"
)

const vendorArtifactMaxBytes = 10 << 20

type Client struct {
	rail     string
	llm      *llm.Client
	maxBytes int64
}

func New(
	rail, endpoint, apiKey, model string,
	timeout time.Duration,
	maxBytes int64,
) (*Client, error) {
	client, err := llm.New(rail, endpoint, apiKey, model, timeout)
	if err != nil {
		return nil, err
	}

	if maxBytes <= 0 || maxBytes > vendorArtifactMaxBytes {
		maxBytes = vendorArtifactMaxBytes
	}

	return &Client{
		rail:     rail,
		llm:      client,
		maxBytes: maxBytes,
	}, nil
}

func (c *Client) Rail() string { return c.rail }

func (c *Client) Model() string { return c.llm.Model() }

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

	answer, err := c.llm.Chat(ctx, llm.Request{
		Messages: []llm.Message{
			{Role: "system", Content: draft.SystemPrompt()},
			{Role: "user", Content: content},
		},
		ResponseFormat: &llm.ResponseFormat{Type: "json_object"},
	})
	if err != nil {
		return extraction.Report{}, err
	}

	raw, err := draft.ExtractJSON(answer.Content)
	if err != nil {
		return extraction.Report{
			Rail:   c.rail,
			Model:  c.llm.Model(),
			Status: extraction.StatusFailed,
			Error:  err.Error(),
		}, nil
	}

	valid, violations := draft.Validate(raw)

	return extraction.Report{
		Rail:       c.rail,
		Model:      c.llm.Model(),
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
			llm.TextPart{Type: "text", Text: "Read the attached document: " + filename},
			llm.ImagePart{
				Type:     "image_url",
				ImageURL: llm.ImageURL{URL: "data:" + mediaType + ";base64," + chain},
			},
		}, nil
	case strings.HasPrefix(mediaType, "text/"),
		mediaType == "application/json",
		mediaType == "application/xml":
		return []any{
			llm.TextPart{Type: "text", Text: "Document " + filename + ":\n" + string(artifact.Bytes)},
		}, nil
	default:
		return nil, fmt.Errorf("%s: content type %s is not supported", rail, mediaType)
	}
}
