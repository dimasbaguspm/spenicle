package config_test

import (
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

//nolint:cyclop // one linear scenario: off, save, reuse, replace, clear
func TestRailResolvesTheSavedSnapToJSONConfigWithoutRestart(t *testing.T) {
	ctx := t.Context()

	db, err := sqlite.Open(ctx, sqlite.Config{Path: filepath.Join(t.TempDir(), "rail.db")})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	t.Cleanup(func() { _ = db.Close() })

	if migrateErr := sqlite.Migrate(ctx, db); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	sealer, err := seal.New("0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	service := settings.New(sqlite.NewStore(db), sealer, clock.System{})
	rail := config.NewRail(service, "https://first.example/snaps", time.Second, 0, nil)

	disabled, err := rail.Current(ctx)
	if err != nil || disabled != nil {
		t.Fatalf("disabled rail: extractor=%v err=%v", disabled, err)
	}

	if _, err = service.SaveSnapToJSON(ctx, entity.SnapToJSON{APIKey: "first-key"}); err != nil {
		t.Fatalf("save first: %v", err)
	}

	extractor, err := rail.Current(ctx)
	if err != nil || extractor == nil {
		t.Fatalf("enabled rail: extractor=%v err=%v", extractor, err)
	}

	reused, err := rail.Current(ctx)
	if err != nil || reused != extractor {
		t.Fatal("an unchanged config must reuse the constructed client")
	}

	if _, err = service.SaveSnapToJSON(ctx, entity.SnapToJSON{APIKey: "second-key"}); err != nil {
		t.Fatalf("save second: %v", err)
	}

	replaced, err := rail.Current(ctx)
	if err != nil || replaced == nil {
		t.Fatalf("replaced rail: extractor=%v err=%v", replaced, err)
	}

	if replaced == extractor {
		t.Fatal("a changed config must build a new client on the next pass")
	}

	if err = service.ClearSnapToJSON(ctx); err != nil {
		t.Fatalf("clear: %v", err)
	}

	off, err := rail.Current(ctx)
	if err != nil || off != nil {
		t.Fatalf("cleared rail: extractor=%v err=%v", off, err)
	}
}
