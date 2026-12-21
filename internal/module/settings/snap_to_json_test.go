package settings_test

import (
	"errors"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestLoadSnapToJSONStartsDisabled(t *testing.T) {
	service, _ := newServiceWithStore(t)

	config, err := service.LoadSnapToJSON(t.Context())
	if err != nil {
		t.Fatalf("load: %v", err)
	}

	if config.Enabled() {
		t.Fatal("a fresh instance must start with receipt reading off")
	}
}

func TestSaveSnapToJSONSealsTheKeyAndReloadsIt(t *testing.T) {
	ctx := t.Context()
	service, store := newServiceWithStore(t)
	key := "sjs_secret_0123456789"

	saved, err := service.SaveSnapToJSON(ctx, entity.SnapToJSON{APIKey: " " + key + " "})
	if err != nil {
		t.Fatalf("save: %v", err)
	}

	if !saved.Enabled() || saved.APIKey != key {
		t.Fatalf("saved = %+v, want the trimmed key", saved)
	}

	raw, found, err := store.Setting(ctx, constant.SettingExtraction)
	if err != nil || !found {
		t.Fatalf("stored setting: found=%v err=%v", found, err)
	}

	if raw == "" || strings.Contains(raw, key) {
		t.Fatal("the setting row must hold the sealed envelope, never the plaintext key")
	}

	if _, legacyFound, legacyErr := store.Setting(ctx, constant.SettingSnapToJSON); legacyErr != nil || legacyFound {
		t.Fatalf("legacy setting row: found=%v err=%v, want absent", legacyFound, legacyErr)
	}

	loaded, err := service.LoadSnapToJSON(ctx)
	if err != nil {
		t.Fatalf("load: %v", err)
	}

	if loaded != saved {
		t.Fatalf("loaded = %+v, want %+v", loaded, saved)
	}
}

func TestSaveSnapToJSONRefusesAnEmptyOrTooLongKey(t *testing.T) {
	tests := []struct {
		name string
		in   entity.SnapToJSON
	}{
		{name: "missing key", in: entity.SnapToJSON{}},
		{name: "whitespace key", in: entity.SnapToJSON{APIKey: "   "}},
		{name: "too long key", in: entity.SnapToJSON{APIKey: strings.Repeat("k", 1025)}},
	}

	service, _ := newServiceWithStore(t)

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			if _, err := service.SaveSnapToJSON(t.Context(), testCase.in); !errors.Is(err, entity.ErrSnapToJSONKey) {
				t.Fatalf("error = %v, want %v", err, entity.ErrSnapToJSONKey)
			}
		})
	}
}

func TestClearSnapToJSONTurnsReadingOffAgain(t *testing.T) {
	ctx := t.Context()
	service, _ := newServiceWithStore(t)

	if _, err := service.SaveSnapToJSON(ctx, entity.SnapToJSON{APIKey: "secret-key"}); err != nil {
		t.Fatalf("save: %v", err)
	}

	if err := service.ClearSnapToJSON(ctx); err != nil {
		t.Fatalf("clear: %v", err)
	}

	config, err := service.LoadSnapToJSON(ctx)
	if err != nil {
		t.Fatalf("load: %v", err)
	}

	if config.Enabled() {
		t.Fatal("clearing must turn receipt reading off")
	}

	if config.APIKey != "" {
		t.Fatal("clearing must remove the saved key")
	}
}
