package handlers

import (
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestApplyExtractionPatchKeepsOrSetsTheActiveProvider(t *testing.T) {
	tests := []struct {
		name     string
		activate bool
		want     string
	}{
		{name: "saving a key leaves the reading provider alone", want: entity.ExtractionProviderOpenRouter},
		{name: "the legacy patch still activates", activate: true, want: entity.ExtractionProviderOpenAI},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			key := "  sk-new  "
			model := "gpt-4o-mini"

			updated, err := applyExtractionPatch(entity.Extraction{
				Active: entity.ExtractionProviderOpenRouter,
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderOpenRouter: {APIKey: "key", Model: "model"},
				},
			}, entity.ExtractionProviderOpenAI, mustSpec(t, entity.ExtractionProviderOpenAI),
				extractionPatchRequest{
					Provider: entity.ExtractionProviderOpenAI, APIKey: &key, Model: &model,
				}, testCase.activate)
			if err != nil {
				t.Fatalf("apply: %v", err)
			}

			if updated.Active != testCase.want {
				t.Fatalf("active = %q, want %q", updated.Active, testCase.want)
			}

			saved, ok := updated.Provider(entity.ExtractionProviderOpenAI)
			if !ok || saved.APIKey != "sk-new" || saved.Model != "gpt-4o-mini" {
				t.Fatalf("saved provider = %+v, ok=%v", saved, ok)
			}
		})
	}
}

func mustSpec(t *testing.T, id string) entity.ExtractionProviderSpec {
	t.Helper()

	spec, ok := entity.ExtractionProviderByID(id)
	if !ok {
		t.Fatalf("unknown provider %q", id)
	}

	return spec
}
