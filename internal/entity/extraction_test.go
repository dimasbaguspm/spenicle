package entity_test

import (
	"errors"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestExtractionNormalize(t *testing.T) {
	tests := []struct {
		name string
		in   entity.Extraction
		want entity.Extraction
	}{
		{
			name: "trims keys and models and keeps known providers",
			in: entity.Extraction{
				Active: " openai ",
				Providers: map[string]entity.ExtractionProvider{
					"openai": {APIKey: " key ", Model: " gpt-4o-mini "},
				},
			},
			want: entity.Extraction{
				Active: entity.ExtractionProviderOpenAI,
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderOpenAI: {APIKey: "key", Model: "gpt-4o-mini"},
				},
			},
		},
		{
			name: "drops an empty key and clears a dangling active",
			in: entity.Extraction{
				Active: "openrouter",
				Providers: map[string]entity.ExtractionProvider{
					"snaptojson": {APIKey: "snap"},
					"openrouter": {APIKey: "   "},
				},
			},
			want: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderSnapToJSON: {APIKey: "snap"},
				},
			},
		},
		{
			name: "a snaptojson provider never carries a model",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					"snaptojson": {APIKey: "snap", SchemaID: " schema-ref ", Model: "ignored"},
				},
			},
			want: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderSnapToJSON: {APIKey: "snap", SchemaID: "schema-ref"},
				},
			},
		},
		{
			name: "an openai-compatible provider never carries a schema id",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					"openai": {APIKey: "key", SchemaID: "ignored", Model: "gpt-4o-mini"},
				},
			},
			want: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderOpenAI: {APIKey: "key", Model: "gpt-4o-mini"},
				},
			},
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			got := testCase.in.Normalize()
			if got.Active != testCase.want.Active {
				t.Fatalf("active = %q, want %q", got.Active, testCase.want.Active)
			}

			if len(got.Providers) != len(testCase.want.Providers) {
				t.Fatalf("providers = %+v, want %+v", got.Providers, testCase.want.Providers)
			}

			for id, want := range testCase.want.Providers {
				if got.Providers[id] != want {
					t.Fatalf("provider %s = %+v, want %+v", id, got.Providers[id], want)
				}
			}
		})
	}
}

func TestExtractionValidate(t *testing.T) {
	tests := []struct {
		name string
		in   entity.Extraction
		want error
	}{
		{
			name: "valid openai provider",
			in: entity.Extraction{
				Active: entity.ExtractionProviderOpenAI,
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderOpenAI: {APIKey: "key", Model: "gpt-4o-mini"},
				},
			},
		},
		{
			name: "valid snaptojson provider",
			in: entity.Extraction{
				Active: entity.ExtractionProviderSnapToJSON,
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderSnapToJSON: {
						APIKey: "key", SchemaID: "0123456789abcdef0123456789abcdef",
					},
				},
			},
		},
		{
			name: "unknown provider",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					"mystery": {APIKey: "key"},
				},
			},
			want: entity.ErrExtractionProviderUnknown,
		},
		{
			name: "missing key",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderSnapToJSON: {},
				},
			},
			want: entity.ErrExtractionKey,
		},
		{
			name: "too long key",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderSnapToJSON: {APIKey: strings.Repeat("k", 1025)},
				},
			},
			want: entity.ErrExtractionKey,
		},
		{
			name: "openai needs a model",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderOpenAI: {APIKey: "key"},
				},
			},
			want: entity.ErrExtractionModel,
		},
		{
			name: "active must be saved",
			in: entity.Extraction{
				Active: entity.ExtractionProviderOpenRouter,
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderSnapToJSON: {APIKey: "key", SchemaID: "schema-ref"},
				},
			},
			want: entity.ErrExtractionProviderUnknown,
		},
		{
			name: "snaptojson needs a schema id",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderSnapToJSON: {APIKey: "key"},
				},
			},
			want: entity.ErrExtractionSchema,
		},
		{
			name: "snaptojson refuses an oversize schema id",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderSnapToJSON: {APIKey: "key", SchemaID: strings.Repeat("s", 65)},
				},
			},
			want: entity.ErrExtractionSchema,
		},
		{
			name: "openai-compatible refuses a schema id",
			in: entity.Extraction{
				Providers: map[string]entity.ExtractionProvider{
					entity.ExtractionProviderOpenAI: {APIKey: "key", SchemaID: "schema-ref", Model: "gpt-4o-mini"},
				},
			},
			want: entity.ErrExtractionSchema,
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.in.Validate()
			if !errors.Is(err, testCase.want) {
				t.Fatalf("error = %v, want %v", err, testCase.want)
			}
		})
	}
}
