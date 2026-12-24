package uat

import (
	"context"
	"errors"
	"fmt"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/rates"
	"github.com/dimasbaguspm/spenicle/internal/module/settings"
	"github.com/dimasbaguspm/spenicle/internal/repository/ecb"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/snaptojson"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func bootRates(
	ctx context.Context,
	endpoint string,
	store *sqlite.Store,
	limits entity.AppConfig,
	clockSystem clock.System,
) (*rates.Service, error) {
	source, err := ecb.New(endpoint, limits.ECBTimeout, clockSystem)
	if err != nil {
		return nil, fmt.Errorf("ecb: %w", err)
	}

	service := rates.New(source, store, clockSystem)

	_, refreshErr := service.Refresh(ctx)

	return service, refreshErr
}

func (w *world) ratesTarget() string {
	return pickEndpoint(w.ratesFault,
		w.options.RatesEndpoint, w.options.RatesDownEndpoint, w.options.RatesBrokenEndpoint)
}

func pickEndpoint(fault faultType, healthy, down, broken string) string {
	switch fault {
	case faultDown:
		return down
	case faultBroken:
		return broken
	case faultNone:
		return healthy
	}

	return healthy
}

type dependencies struct {
	rates rates.Contract
	cache *rates.Service
}

func (w *world) dependencies(
	ctx context.Context,
	store *sqlite.Store,
	limits entity.AppConfig,
	clockSystem clock.System,
) (dependencies, error) {
	var built dependencies

	if target := w.ratesTarget(); target != "" {
		service, ratesErr := bootRates(ctx, target, store, limits, clockSystem)
		if service == nil {
			return dependencies{}, fmt.Errorf("rates: %w", ratesErr)
		}

		built.rates = service
		built.cache = service
	}

	return built, nil
}

func (w *world) seedExtraction(ctx context.Context, settingsService *settings.Service) error {
	if w.rail == "" {
		return nil
	}

	endpoint, err := w.extractionEndpoint()
	if err != nil {
		return err
	}

	w.railEndpoint = endpoint

	if w.rail != snaptojson.RailName {
		return fmt.Errorf("unknown extraction rail %q", w.rail)
	}

	_, err = settingsService.SaveSnapToJSON(ctx, entity.SnapToJSON{
		APIKey:   stubKey,
		SchemaID: stubSchemaID,
	})

	return err
}

func (w *world) railEndpoints() map[string]string {
	endpoints := map[string]string{}

	if w.railEndpoint != "" {
		endpoints[snaptojson.RailName] = w.railEndpoint
	}

	return endpoints
}

func (w *world) extractionEndpoint() (string, error) {
	if w.rail == "" {
		return entity.DefaultSnapToJSONEndpoint, nil
	}

	if w.rail != snaptojson.RailName {
		return "", fmt.Errorf("unknown extraction rail %q", w.rail)
	}

	endpoint := pickEndpoint(w.extractionFault,
		w.options.SnapEndpoint, w.options.SnapDownEndpoint, w.options.SnapBrokenEndpoint)
	if endpoint == "" {
		return "", errors.New("the snaptojson rail needs the mock service: run with Docker")
	}

	return endpoint, nil
}
