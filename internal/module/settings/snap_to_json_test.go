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

//nolint:cyclop // one linear save, seal and reload scenario
func TestSaveSnapToJSONSealsTheKeyAndReloadsIt(t *testing.T) {
	ctx := t.Context()
	service, store := newServiceWithStore(t)
	key := "sjs_secret_0123456789"
	schemaID := "0123456789abcdef0123456789abcdef"

	saved, err := service.SaveSnapToJSON(ctx, entity.SnapToJSON{
		APIKey: " " + key + " ", SchemaID: " " + schemaID + " ",
	})
	if err != nil {
		t.Fatalf("save: %v", err)
	}

	if !saved.Enabled() || saved.APIKey != key || saved.SchemaID != schemaID {
		t.Fatalf("saved = %+v, want the trimmed key and schema id", saved)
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

func TestSaveSnapToJSONRefusesAnUnusableKeyOrSchema(t *testing.T) {
	tests := []struct {
		name string
		in   entity.SnapToJSON
		want error
	}{
		{name: "missing key", in: entity.SnapToJSON{SchemaID: "schema-ref"}, want: entity.ErrSnapToJSONKey},
		{name: "whitespace key", in: entity.SnapToJSON{APIKey: "   ", SchemaID: "schema-ref"}, want: entity.ErrSnapToJSONKey},
		{name: "too long key", in: entity.SnapToJSON{APIKey: strings.Repeat("k", 1025), SchemaID: "schema-ref"}, want: entity.ErrSnapToJSONKey},
		{name: "missing schema id", in: entity.SnapToJSON{APIKey: "key"}, want: entity.ErrSnapToJSONSchema},
		{name: "whitespace schema id", in: entity.SnapToJSON{APIKey: "key", SchemaID: "   "}, want: entity.ErrSnapToJSONSchema},
		{name: "too long schema id", in: entity.SnapToJSON{APIKey: "key", SchemaID: strings.Repeat("s", 65)}, want: entity.ErrSnapToJSONSchema},
	}

	service, _ := newServiceWithStore(t)

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			if _, err := service.SaveSnapToJSON(t.Context(), testCase.in); !errors.Is(err, testCase.want) {
				t.Fatalf("error = %v, want %v", err, testCase.want)
			}
		})
	}
}

func TestClearSnapToJSONTurnsReadingOffAgain(t *testing.T) {
	ctx := t.Context()
	service, _ := newServiceWithStore(t)

	if _, err := service.SaveSnapToJSON(ctx, entity.SnapToJSON{
		APIKey: "secret-key", SchemaID: "schema-ref",
	}); err != nil {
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

	if config.APIKey != "" || config.SchemaID != "" {
		t.Fatal("clearing must remove the saved key and schema id")
	}
}
