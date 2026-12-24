package config

import (
	"context"
	"crypto/sha256"
	"fmt"
	"log/slog"
	"strings"
	"sync"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/settings"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/openai"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/snaptojson"
)

// Router resolves the saved extraction providers from the sealed settings row on each
// pass, so both processes see a UI change without a restart and reuse one client per
// provider configuration. New captures use the active provider; polling a capture uses
// the provider that produced its job ref.
type Router struct {
	settings  settings.Contract
	endpoints map[string]string
	timeout   time.Duration
	maxBytes  int64
	logger    *logging.Logger

	mu      sync.Mutex
	clients map[string]cachedClient
	active  string
	enabled bool
}

type cachedClient struct {
	fingerprint [32]byte
	client      extraction.Extractor
}

func NewRouter(
	settingsService settings.Contract,
	endpoints map[string]string,
	timeout time.Duration,
	maxBytes int64,
	logger *logging.Logger,
) *Router {
	copied := map[string]string{}
	for rail, endpoint := range endpoints {
		copied[rail] = endpoint
	}

	return &Router{
		settings:  settingsService,
		endpoints: copied,
		timeout:   timeout,
		maxBytes:  maxBytes,
		logger:    logger,
		clients:   map[string]cachedClient{},
	}
}

func (r *Router) Current(ctx context.Context) (extraction.Extractor, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Common.Config.Router.Current")
	defer endSpan()

	config, err := r.settings.LoadExtraction(ctx)
	if err != nil {
		return nil, fmt.Errorf("extraction settings: %w", err)
	}

	if !config.Enabled() {
		r.mu.Lock()
		wasEnabled := r.enabled
		r.enabled = false
		r.active = ""
		r.mu.Unlock()

		if wasEnabled && r.logger != nil {
			r.logger.Info(ctx, "no extraction rail configured: captures stay manual")
		}

		return nil, nil //nolint:nilnil // nil extractor is the documented "disabled" mode
	}

	providerID := config.Active
	provider, _ := config.Provider(providerID)

	extractor, err := r.extractor(providerID, provider)
	if err != nil {
		return nil, fmt.Errorf("extraction rail %s: %w", providerID, err)
	}

	r.mu.Lock()
	wasEnabled := r.enabled
	previous := r.active
	r.enabled = true
	r.active = providerID
	r.mu.Unlock()

	if (!wasEnabled || previous != providerID) && r.logger != nil {
		r.logger.Info(ctx, "extraction rail enabled", slog.String("rail", extractor.Rail()))
	}

	return extractor, nil
}

//nolint:ireturn // the provider seam returns the extractor interface by design
func (r *Router) For(ctx context.Context, rail string) (extraction.Extractor, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Common.Config.Router.For")
	defer endSpan()

	rail = strings.TrimSpace(rail)
	if rail == "" {
		return r.Current(ctx)
	}

	config, err := r.settings.LoadExtraction(ctx)
	if err != nil {
		return nil, fmt.Errorf("extraction settings: %w", err)
	}

	provider, ok := config.Provider(rail)
	if !ok || provider.APIKey == "" {
		return nil, fmt.Errorf("%w: extraction provider %s is not saved", entity.ErrInvalidState, rail)
	}

	extractor, err := r.extractor(rail, provider)
	if err != nil {
		return nil, fmt.Errorf("extraction rail %s: %w", rail, err)
	}

	return extractor, nil
}

//nolint:ireturn // the provider seam returns the extractor interface by design
func (r *Router) extractor(
	providerID string,
	provider entity.ExtractionProvider,
) (extraction.Extractor, error) {
	spec, ok := entity.ExtractionProviderByID(providerID)
	if !ok {
		return nil, entity.ErrExtractionProviderUnknown
	}

	endpoint := spec.BaseURL
	if override := strings.TrimSpace(r.endpoints[providerID]); override != "" {
		endpoint = override
	}

	fingerprint := sha256.Sum256([]byte(strings.Join(
		[]string{providerID, endpoint, provider.SchemaID, provider.Model, provider.APIKey}, "\x00",
	)))

	r.mu.Lock()
	if cached, found := r.clients[providerID]; found && cached.fingerprint == fingerprint {
		client := cached.client
		r.mu.Unlock()

		return client, nil
	}
	r.mu.Unlock()

	client, err := buildClient(spec, endpoint, provider, r.timeout, r.maxBytes)
	if err != nil {
		return nil, err
	}

	r.mu.Lock()
	r.clients[providerID] = cachedClient{fingerprint: fingerprint, client: client}
	r.mu.Unlock()

	return client, nil
}

//nolint:ireturn // the provider seam returns the extractor interface by design
func buildClient(
	spec entity.ExtractionProviderSpec,
	endpoint string,
	provider entity.ExtractionProvider,
	timeout time.Duration,
	maxBytes int64,
) (extraction.Extractor, error) {
	switch spec.Kind {
	case entity.ExtractionKindSnapToJSON:
		client, err := snaptojson.New(endpoint, provider.APIKey, provider.SchemaID, timeout, maxBytes)
		if err != nil {
			return nil, err
		}

		return client, nil
	case entity.ExtractionKindOpenAICompatible:
		client, err := openai.New(
			spec.ID, endpoint, provider.APIKey, provider.Model, timeout, maxBytes,
		)
		if err != nil {
			return nil, err
		}

		return client, nil
	default:
		return nil, fmt.Errorf("extraction kind %q is not supported", spec.Kind)
	}
}
