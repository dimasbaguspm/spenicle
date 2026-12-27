package config

import (
	"context"
	"fmt"
	"strings"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/llm"
)

func (r *Router) Assistant(ctx context.Context) (*llm.Client, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Common.Config.Router.Assistant")
	defer endSpan()

	settings, err := r.settings.LoadAssistant(ctx)
	if err != nil {
		return nil, err
	}

	if settings.Provider == "" {
		return nil, entity.ErrAssistantNotConfigured
	}

	spec, ok := entity.ExtractionProviderByID(settings.Provider)
	if !ok || spec.Kind != entity.ExtractionKindOpenAICompatible {
		return nil, entity.ErrAssistantProvider
	}

	extraction, err := r.settings.LoadExtraction(ctx)
	if err != nil {
		return nil, err
	}

	provider, found := extraction.Provider(settings.Provider)
	if !found || provider.APIKey == "" || provider.Model == "" {
		return nil, entity.ErrAssistantProvider
	}

	endpoint := spec.BaseURL
	if override := strings.TrimSpace(r.endpoints[settings.Provider]); override != "" {
		endpoint = override
	}

	client, err := llm.New(
		settings.Provider, endpoint, provider.APIKey, provider.Model, r.timeout,
	)
	if err != nil {
		return nil, fmt.Errorf("assistant provider %s: %w", settings.Provider, err)
	}

	return client, nil
}
