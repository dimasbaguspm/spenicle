package settings_test

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestLoadExtractionStartsDisabled(t *testing.T) {
	service, _ := newServiceWithStore(t)

	config, err := service.LoadExtraction(t.Context())
	if err != nil {
		t.Fatalf("load: %v", err)
	}

	if config.Enabled() || len(config.Providers) != 0 {
		t.Fatalf("fresh extraction config = %+v, want empty", config)
	}
}

//nolint:cyclop // one linear scenario saving, switching and keeping two providers
func TestSaveExtractionKeepsSeveralProvidersSealed(t *testing.T) {
	ctx := t.Context()
	service, store := newServiceWithStore(t)

	in := entity.Extraction{
		Active: entity.ExtractionProviderOpenAI,
		Providers: map[string]entity.ExtractionProvider{
			entity.ExtractionProviderSnapToJSON: {
				APIKey: "sjs_secret", SchemaID: "schema-ref",
			},
			entity.ExtractionProviderOpenAI: {APIKey: "sk-or-secret", Model: "gpt-4o-mini"},
		},
	}

	saved, err := service.SaveExtraction(ctx, in)
	if err != nil {
		t.Fatalf("save: %v", err)
	}

	if saved.Active != entity.ExtractionProviderOpenAI {
		t.Fatalf("active = %q", saved.Active)
	}

	raw, found, err := store.Setting(ctx, constant.SettingExtraction)
	if err != nil || !found {
		t.Fatalf("stored setting: found=%v err=%v", found, err)
	}

	if strings.Contains(raw, "sjs_secret") || strings.Contains(raw, "sk-or-secret") {
		t.Fatal("the extraction setting must never hold a plaintext key")
	}

	loaded, err := service.LoadExtraction(ctx)
	if err != nil {
		t.Fatalf("load: %v", err)
	}

	if len(loaded.Providers) != 2 || loaded.Active != entity.ExtractionProviderOpenAI {
		t.Fatalf("loaded = %+v", loaded)
	}

	loaded.Active = entity.ExtractionProviderSnapToJSON
	if _, err = service.SaveExtraction(ctx, loaded); err != nil {
		t.Fatalf("switch active: %v", err)
	}

	reloaded, err := service.LoadExtraction(ctx)
	if err != nil {
		t.Fatalf("reload: %v", err)
	}

	if reloaded.Active != entity.ExtractionProviderSnapToJSON {
		t.Fatalf("active = %q, want snaptojson", reloaded.Active)
	}

	if reloaded.Providers[entity.ExtractionProviderOpenAI].APIKey != "sk-or-secret" {
		t.Fatal("switching active must keep the other provider's key")
	}

	if reloaded.Providers[entity.ExtractionProviderSnapToJSON].SchemaID != "schema-ref" {
		t.Fatal("switching active must keep the other provider's schema id")
	}
}

func TestLoadExtractionFallsBackToTheLegacySnapToJSONRow(t *testing.T) {
	ctx := t.Context()
	service, store := newServiceWithStore(t)

	sealer, err := seal.New("0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	raw, err := json.Marshal(entity.SnapToJSON{APIKey: "legacy-key"})
	if err != nil {
		t.Fatalf("encode legacy: %v", err)
	}

	sealed, err := sealer.Seal(ctx, raw)
	if err != nil {
		t.Fatalf("seal legacy: %v", err)
	}

	if err = store.SetSetting(ctx, constant.SettingSnapToJSON, sealed); err != nil {
		t.Fatalf("store legacy: %v", err)
	}

	config, err := service.LoadExtraction(ctx)
	if err != nil {
		t.Fatalf("load: %v", err)
	}

	if config.Active != "" || config.Enabled() {
		t.Fatalf("legacy fallback = %+v, want a saved key with reading off until a schema id is set", config)
	}

	if config.Providers[entity.ExtractionProviderSnapToJSON].APIKey != "legacy-key" {
		t.Fatalf("legacy fallback = %+v, want the old key kept", config)
	}

	if _, err = service.ClearExtractionProvider(ctx, entity.ExtractionProviderSnapToJSON); err != nil {
		t.Fatalf("clear legacy: %v", err)
	}

	cleared, err := service.LoadExtraction(ctx)
	if err != nil {
		t.Fatalf("load cleared: %v", err)
	}

	if cleared.Enabled() {
		t.Fatalf("cleared legacy must stay off despite the old row: %+v", cleared)
	}
}

func TestClearExtractionProviderKeepsTheOthers(t *testing.T) {
	ctx := t.Context()
	service, _ := newServiceWithStore(t)

	_, err := service.SaveExtraction(ctx, entity.Extraction{
		Active: entity.ExtractionProviderOpenRouter,
		Providers: map[string]entity.ExtractionProvider{
			entity.ExtractionProviderOpenAI:     {APIKey: "openai-key", Model: "gpt-4o-mini"},
			entity.ExtractionProviderOpenRouter: {APIKey: "router-key", Model: "openai/gpt-4o-mini"},
		},
	})
	if err != nil {
		t.Fatalf("save: %v", err)
	}

	cleared, err := service.ClearExtractionProvider(ctx, entity.ExtractionProviderOpenRouter)
	if err != nil {
		t.Fatalf("clear: %v", err)
	}

	if cleared.Active != "" || len(cleared.Providers) != 1 {
		t.Fatalf("cleared = %+v", cleared)
	}

	if _, ok := cleared.Provider(entity.ExtractionProviderOpenAI); !ok {
		t.Fatal("clearing one provider must keep the next")
	}

	if _, err = service.ClearExtractionProvider(ctx, "mystery"); !errors.Is(err, entity.ErrExtractionProviderUnknown) {
		t.Fatalf("unknown clear error = %v", err)
	}

	if _, err = service.SaveExtraction(ctx, entity.Extraction{
		Providers: map[string]entity.ExtractionProvider{
			entity.ExtractionProviderOpenAI: {APIKey: "openai-key"},
		},
	}); !errors.Is(err, entity.ErrExtractionModel) {
		t.Fatalf("missing model error = %v", err)
	}
}

func TestSaveSnapToJSONMergesIntoTheExtractionMap(t *testing.T) {
	ctx := t.Context()
	service, _ := newServiceWithStore(t)

	_, err := service.SaveExtraction(ctx, entity.Extraction{
		Active: entity.ExtractionProviderOpenAI,
		Providers: map[string]entity.ExtractionProvider{
			entity.ExtractionProviderOpenAI: {APIKey: "openai-key", Model: "gpt-4o-mini"},
		},
	})
	if err != nil {
		t.Fatalf("save extraction: %v", err)
	}

	if _, err = service.SaveSnapToJSON(ctx, entity.SnapToJSON{
		APIKey: "snap-key", SchemaID: "schema-ref",
	}); err != nil {
		t.Fatalf("save snaptojson: %v", err)
	}

	config, err := service.LoadExtraction(ctx)
	if err != nil {
		t.Fatalf("load: %v", err)
	}

	if config.Active != entity.ExtractionProviderSnapToJSON || len(config.Providers) != 2 {
		t.Fatalf("config = %+v, want snaptojson active with both providers saved", config)
	}
}
