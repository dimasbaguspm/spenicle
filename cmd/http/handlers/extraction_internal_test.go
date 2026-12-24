package handlers

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

//nolint:cyclop // one response asserting catalog, secret absence and saved/active flags
func TestExtractionResponseNeverCarriesAKey(t *testing.T) {
	secret := "sk-or-never-echo-me"
	schemaID := "0123456789abcdef0123456789abcdef"
	body, err := json.Marshal(toExtractionResponse(entity.Extraction{
		Active: entity.ExtractionProviderOpenRouter,
		Providers: map[string]entity.ExtractionProvider{
			entity.ExtractionProviderSnapToJSON: {APIKey: "snap-secret", SchemaID: schemaID},
			entity.ExtractionProviderOpenRouter: {APIKey: secret, Model: "openai/gpt-4o-mini"},
		},
	}))
	if err != nil {
		t.Fatalf("encode payload: %v", err)
	}

	if strings.Contains(string(body), secret) || strings.Contains(string(body), "snap-secret") ||
		strings.Contains(string(body), "api_key") {
		t.Fatalf("payload leaks a key: %s", body)
	}

	var decoded extractionResponse
	if decodeErr := json.Unmarshal(body, &decoded); decodeErr != nil {
		t.Fatalf("decode payload: %v", decodeErr)
	}

	if decoded.Active != entity.ExtractionProviderOpenRouter {
		t.Fatalf("active = %q", decoded.Active)
	}

	seen := map[string]extractionProviderResponse{}
	for _, provider := range decoded.Providers {
		seen[provider.ID] = provider
	}

	for _, id := range []string{
		entity.ExtractionProviderSnapToJSON,
		entity.ExtractionProviderOpenAI,
		entity.ExtractionProviderOpenRouter,
		entity.ExtractionProviderOpenCodeGo,
	} {
		if _, ok := seen[id]; !ok {
			t.Fatalf("catalog is missing %q: %s", id, body)
		}
	}

	if !seen[entity.ExtractionProviderSnapToJSON].Saved || seen[entity.ExtractionProviderSnapToJSON].Active {
		t.Fatalf("snaptojson entry = %+v", seen[entity.ExtractionProviderSnapToJSON])
	}

	if seen[entity.ExtractionProviderSnapToJSON].SchemaID != schemaID {
		t.Fatalf("snaptojson schema_id = %q, want %q",
			seen[entity.ExtractionProviderSnapToJSON].SchemaID, schemaID)
	}

	if !seen[entity.ExtractionProviderOpenRouter].Active ||
		seen[entity.ExtractionProviderOpenRouter].Model != "openai/gpt-4o-mini" {
		t.Fatalf("openrouter entry = %+v", seen[entity.ExtractionProviderOpenRouter])
	}

	if seen[entity.ExtractionProviderOpenAI].Saved {
		t.Fatal("an unsaved provider must not report saved")
	}
}
