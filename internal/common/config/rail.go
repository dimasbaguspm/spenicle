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
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/snaptojson"
)

// Rail resolves SnapToJSON from the sealed settings row on each pass, so both
// processes see a UI change without a restart and reuse one client per config.
type Rail struct {
	settings settings.Contract
	endpoint string
	timeout  time.Duration
	maxBytes int64
	logger   *logging.Logger

	mu          sync.Mutex
	fingerprint [32]byte
	client      extraction.Extractor
	hasClient   bool
	enabled     bool
}

func NewRail(
	settingsService settings.Contract,
	endpoint string,
	timeout time.Duration,
	maxBytes int64,
	logger *logging.Logger,
) *Rail {
	if strings.TrimSpace(endpoint) == "" {
		endpoint = entity.DefaultSnapToJSONEndpoint
	}

	return &Rail{
		settings: settingsService,
		endpoint: endpoint,
		timeout:  timeout,
		maxBytes: maxBytes,
		logger:   logger,
	}
}

func (r *Rail) Current(ctx context.Context) (extraction.Extractor, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Common.Config.Rail.Current")
	defer endSpan()

	config, err := r.settings.LoadSnapToJSON(ctx)
	if err != nil {
		return nil, fmt.Errorf("snaptojson settings: %w", err)
	}

	if !config.Enabled() {
		r.mu.Lock()
		wasEnabled := r.enabled
		r.enabled = false
		r.hasClient = false
		r.client = nil
		r.mu.Unlock()

		if wasEnabled && r.logger != nil {
			r.logger.Info(ctx, "no extraction rail configured: captures stay manual")
		}

		return nil, nil //nolint:nilnil // nil extractor is the documented "disabled" mode
	}

	normalized := config.Normalize()
	fingerprint := sha256.Sum256([]byte(normalized.APIKey))

	r.mu.Lock()
	if r.hasClient && r.fingerprint == fingerprint {
		client := r.client
		r.mu.Unlock()

		return client, nil
	}

	wasEnabled := r.enabled
	r.mu.Unlock()

	client, err := snaptojson.New(r.endpoint, normalized.APIKey, r.timeout, r.maxBytes)
	if err != nil {
		return nil, fmt.Errorf("snaptojson rail: %w", err)
	}

	r.mu.Lock()
	r.fingerprint = fingerprint
	r.client = client
	r.hasClient = true
	r.enabled = true
	r.mu.Unlock()

	if !wasEnabled && r.logger != nil {
		r.logger.Info(ctx, "extraction rail enabled", slog.String("rail", client.Rail()))
	}

	return client, nil
}
