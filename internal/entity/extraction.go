package entity

import (
	"errors"
	"strings"
)

const (
	ExtractionKindSnapToJSON       = "snaptojson"
	ExtractionKindOpenAICompatible = "openai_compatible"

	ExtractionProviderSnapToJSON = "snaptojson"
	ExtractionProviderOpenAI     = "openai"
	ExtractionProviderOpenRouter = "openrouter"
	ExtractionProviderOpenCodeGo = "opencode_go"
	ExtractionMediaImage         = "image"
	ExtractionMediaText          = "text"
	maxExtractionAPIKeyLength    = 1024
	maxExtractionSchemaIDLength  = 64
	maxExtractionModelLength     = 200
	openAIChatCompletionsPath    = "/chat/completions"
	defaultOpenAIBaseURL         = "https://api.openai.com/v1"
	defaultOpenRouterBaseURL     = "https://openrouter.ai/api/v1"
	defaultOpenCodeGoBaseURL     = "https://opencode.ai/inference/go/openai/v1"
)

var (
	ErrExtractionProviderUnknown = errors.New("unknown extraction provider")
	ErrExtractionKey             = errors.New("an extraction provider needs an API key (1-1024 characters)")
	ErrExtractionModel           = errors.New("an extraction provider needs a model (1-200 characters)")
	ErrExtractionSchema          = errors.New("SnapToJSON needs a schema_id (1-64 characters)")
	ErrExtractionProviderInUse   = errors.New("an extraction provider still has captures waiting")
)

type ExtractionProviderSpec struct {
	ID      string   `json:"id"`
	Label   string   `json:"label"`
	Kind    string   `json:"kind"`
	BaseURL string   `json:"-"`
	Models  []string `json:"models"`
	Media   []string `json:"media"`
}

func (s ExtractionProviderSpec) RequiresModel() bool {
	return s.Kind == ExtractionKindOpenAICompatible
}

func ExtractionProviderSpecs() []ExtractionProviderSpec {
	return []ExtractionProviderSpec{
		{
			ID:      ExtractionProviderSnapToJSON,
			Label:   "SnapToJSON",
			Kind:    ExtractionKindSnapToJSON,
			BaseURL: DefaultSnapToJSONEndpoint,
			Models:  []string{},
			Media:   []string{ExtractionMediaImage, ExtractionMediaText},
		},
		{
			ID:      ExtractionProviderOpenAI,
			Label:   "OpenAI",
			Kind:    ExtractionKindOpenAICompatible,
			BaseURL: defaultOpenAIBaseURL + openAIChatCompletionsPath,
			Models:  []string{"gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"},
			Media:   []string{ExtractionMediaImage, ExtractionMediaText},
		},
		{
			ID:      ExtractionProviderOpenRouter,
			Label:   "OpenRouter",
			Kind:    ExtractionKindOpenAICompatible,
			BaseURL: defaultOpenRouterBaseURL + openAIChatCompletionsPath,
			Models:  []string{"openai/gpt-4o-mini", "google/gemini-2.0-flash-001"},
			Media:   []string{ExtractionMediaImage, ExtractionMediaText},
		},
		{
			ID:      ExtractionProviderOpenCodeGo,
			Label:   "OpenCode Go",
			Kind:    ExtractionKindOpenAICompatible,
			BaseURL: defaultOpenCodeGoBaseURL + openAIChatCompletionsPath,
			Models:  []string{"deepseek-v4.1-flash", "glm-5.4", "gpt-5.6-luna"},
			Media:   []string{ExtractionMediaImage, ExtractionMediaText},
		},
	}
}

func ExtractionProviderByID(id string) (ExtractionProviderSpec, bool) {
	for _, spec := range ExtractionProviderSpecs() {
		if spec.ID == id {
			return spec, true
		}
	}

	return ExtractionProviderSpec{}, false
}

type ExtractionProvider struct {
	APIKey   string `json:"api_key"`
	SchemaID string `json:"schema_id,omitempty"`
	Model    string `json:"model,omitempty"`
}

type Extraction struct {
	Active    string                        `json:"active,omitempty"`
	Providers map[string]ExtractionProvider `json:"providers,omitempty"`
}

func DefaultExtraction() Extraction {
	return Extraction{}
}

func (e Extraction) Normalize() Extraction {
	normalized := Extraction{Active: strings.TrimSpace(e.Active), Providers: map[string]ExtractionProvider{}}

	for id, provider := range e.Providers {
		trimmedID := strings.TrimSpace(id)
		if trimmedID == "" {
			continue
		}

		entry := ExtractionProvider{
			APIKey:   strings.TrimSpace(provider.APIKey),
			SchemaID: strings.TrimSpace(provider.SchemaID),
			Model:    strings.TrimSpace(provider.Model),
		}

		if spec, ok := ExtractionProviderByID(trimmedID); ok {
			if spec.Kind == ExtractionKindSnapToJSON {
				entry.Model = ""
			} else {
				entry.SchemaID = ""
			}
		}

		if entry.APIKey == "" {
			continue
		}

		normalized.Providers[trimmedID] = entry
	}

	if provider, ok := normalized.Providers[normalized.Active]; !ok ||
		(normalized.Active == ExtractionProviderSnapToJSON && provider.SchemaID == "") {
		normalized.Active = ""
	}

	return normalized
}

func (e Extraction) Enabled() bool {
	provider, ok := e.Providers[e.Active]

	if !ok || e.Active == "" {
		return false
	}

	if e.Active == ExtractionProviderSnapToJSON {
		return provider.APIKey != "" && provider.SchemaID != ""
	}

	return true
}

func (e Extraction) Provider(id string) (ExtractionProvider, bool) {
	provider, ok := e.Providers[id]

	return provider, ok
}

func (e Extraction) Validate() error {
	for id, provider := range e.Providers {
		if err := validateExtractionProvider(id, provider); err != nil {
			return err
		}
	}

	if e.Active != "" {
		if _, ok := e.Providers[e.Active]; !ok {
			return ErrExtractionProviderUnknown
		}
	}

	return nil
}

func validateExtractionProvider(id string, provider ExtractionProvider) error {
	spec, ok := ExtractionProviderByID(id)
	if !ok {
		return ErrExtractionProviderUnknown
	}

	if provider.APIKey == "" || len(provider.APIKey) > maxExtractionAPIKeyLength {
		return ErrExtractionKey
	}

	if spec.RequiresModel() {
		if provider.Model == "" || len(provider.Model) > maxExtractionModelLength {
			return ErrExtractionModel
		}
	} else if provider.Model != "" {
		return ErrExtractionModel
	}

	if spec.Kind == ExtractionKindSnapToJSON {
		if provider.SchemaID == "" || len(provider.SchemaID) > maxExtractionSchemaIDLength {
			return ErrExtractionSchema
		}
	} else if provider.SchemaID != "" {
		return ErrExtractionSchema
	}

	return nil
}
