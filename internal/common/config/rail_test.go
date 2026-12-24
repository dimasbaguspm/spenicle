package config_test

import (
	"errors"
	"path/filepath"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/settings"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func newRouterService(t *testing.T) (*settings.Service, *config.Router) {
	t.Helper()

	db, err := sqlite.Open(t.Context(), sqlite.Config{Path: filepath.Join(t.TempDir(), "rail.db")})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	t.Cleanup(func() { _ = db.Close() })

	if migrateErr := sqlite.Migrate(t.Context(), db); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	sealer, err := seal.New("0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	service := settings.New(sqlite.NewStore(db), sealer, clock.System{})
	router := config.NewRouter(service, map[string]string{
		"snaptojson": "https://first.example/snaps",
		"openai":     "https://chat.example/chat/completions",
	}, time.Second, 0, nil)

	return service, router
}

//nolint:cyclop // one linear scenario: off, save, reuse, replace, clear
func TestRouterResolvesTheSavedSnapToJSONConfigWithoutRestart(t *testing.T) {
	ctx := t.Context()
	service, router := newRouterService(t)

	disabled, err := router.Current(ctx)
	if err != nil || disabled != nil {
		t.Fatalf("disabled rail: extractor=%v err=%v", disabled, err)
	}

	if _, err = service.SaveSnapToJSON(ctx, entity.SnapToJSON{
		APIKey: "first-key", SchemaID: "schema-ref",
	}); err != nil {
		t.Fatalf("save first: %v", err)
	}

	extractor, err := router.Current(ctx)
	if err != nil || extractor == nil {
		t.Fatalf("enabled rail: extractor=%v err=%v", extractor, err)
	}

	reused, err := router.Current(ctx)
	if err != nil || reused != extractor {
		t.Fatal("an unchanged config must reuse the constructed client")
	}

	if _, err = service.SaveSnapToJSON(ctx, entity.SnapToJSON{
		APIKey: "second-key", SchemaID: "schema-ref",
	}); err != nil {
		t.Fatalf("save second: %v", err)
	}

	replaced, err := router.Current(ctx)
	if err != nil || replaced == nil {
		t.Fatalf("replaced rail: extractor=%v err=%v", replaced, err)
	}

	if replaced == extractor {
		t.Fatal("a changed config must build a new client on the next pass")
	}

	if err = service.ClearSnapToJSON(ctx); err != nil {
		t.Fatalf("clear: %v", err)
	}

	off, err := router.Current(ctx)
	if err != nil || off != nil {
		t.Fatalf("cleared rail: extractor=%v err=%v", off, err)
	}
}

func TestRouterKeepsSavedProvidersResolvableForPolling(t *testing.T) {
	ctx := t.Context()
	service, router := newRouterService(t)

	saved := entity.Extraction{
		Active: entity.ExtractionProviderOpenAI,
		Providers: map[string]entity.ExtractionProvider{
			entity.ExtractionProviderSnapToJSON: {APIKey: "snap-key", SchemaID: "schema-ref"},
			entity.ExtractionProviderOpenAI:     {APIKey: "openai-key", Model: "gpt-4o-mini"},
		},
	}

	if _, err := service.SaveExtraction(ctx, saved); err != nil {
		t.Fatalf("save extraction: %v", err)
	}

	active, err := router.Current(ctx)
	if err != nil || active == nil {
		t.Fatalf("active extractor = %v, err = %v", active, err)
	}

	if active.Rail() != entity.ExtractionProviderOpenAI || active.Model() != "gpt-4o-mini" {
		t.Fatalf("active rail = %q model = %q", active.Rail(), active.Model())
	}

	polling, err := router.For(ctx, entity.ExtractionProviderSnapToJSON)
	if err != nil || polling == nil {
		t.Fatalf("saved rail = %v, err = %v", polling, err)
	}

	if polling.Rail() != entity.ExtractionProviderSnapToJSON {
		t.Fatalf("polling rail = %q, want snaptojson", polling.Rail())
	}

	if _, err = router.For(ctx, entity.ExtractionProviderOpenRouter); !errors.Is(err, entity.ErrInvalidState) {
		t.Fatalf("missing rail error = %v, want invalid state", err)
	}

	if _, err = service.ClearExtractionProvider(ctx, entity.ExtractionProviderSnapToJSON); err != nil {
		t.Fatalf("clear snaptojson: %v", err)
	}

	if polling, err = router.For(ctx, entity.ExtractionProviderSnapToJSON); !errors.Is(err, entity.ErrInvalidState) {
		t.Fatalf("cleared polling rail = %v, err = %v", polling, err)
	}
}
