package handlers

import (
	"context"
	"net/http"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type extractionProviderResponse struct {
	ID       string   `json:"id"`
	Label    string   `json:"label"`
	Kind     string   `json:"kind"`
	Models   []string `json:"models"`
	Media    []string `json:"media"`
	Saved    bool     `json:"saved"`
	Active   bool     `json:"active"`
	SchemaID string   `json:"schema_id,omitempty"`
	Model    string   `json:"model,omitempty"`
}

type extractionResponse struct {
	Active    string                       `json:"active,omitempty"`
	Providers []extractionProviderResponse `json:"providers"`
}

type extractionPatchRequest struct {
	Provider string  `json:"provider"            validate:"required,max=64"`
	APIKey   *string `json:"api_key,omitempty"   validate:"omitempty,max=1024"`
	SchemaID *string `json:"schema_id,omitempty" validate:"omitempty,max=64"`
	Model    *string `json:"model,omitempty"     validate:"omitempty,max=200"`
	Active   *bool   `json:"active,omitempty"    validate:"omitempty"`
}

type extractionDeleteRequest struct {
	Provider string `query:"provider" validate:"omitempty,max=64"`
}

// @Summary     The extraction provider configuration
// @Description Root credential only. Lists the built-in providers with whether each one has a saved key and which one is active, plus the model hints and media each provider accepts. SnapToJSON also reports its saved schema_id. A saved key is never echoed. `active` is empty when receipt reading is off.
// @Tags        settings
// @Produce     json
// @Success     200 {object} extractionResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/extraction [get]
func (s *Server) GetExtraction(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Extraction.Get")
	defer endSpan()

	config, err := s.deps.Settings.LoadExtraction(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toExtractionResponse(config))
}

// @Summary     Save an extraction provider, make it active, or turn it off
// @Description Root credential only. Saves or replaces one provider's API key and optional model in the sealed extraction setting, and makes that provider the one new captures use. Switching to an already-saved provider may omit `api_key`; a new provider needs one. A model is required for OpenAI-compatible providers, and SnapToJSON needs a `schema_id` on its first save (optional afterwards to keep the saved schema). `active:false` on the active provider turns receipt reading off without removing its key. The response never carries a key.
// @Tags        settings
// @Accept      json
// @Param       body body extractionPatchRequest true "the provider configuration"
// @Produce     json
// @Success     200 {object} extractionResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/extraction [patch]
func (s *Server) PatchExtraction(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Extraction.Patch")
	defer endSpan()

	var request extractionPatchRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	providerID := strings.TrimSpace(request.Provider)

	spec, known := entity.ExtractionProviderByID(providerID)
	if !known {
		s.writeClassified(ctx, w, entity.ErrExtractionProviderUnknown)

		return
	}

	current, err := s.deps.Settings.LoadExtraction(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if request.Active != nil && !*request.Active {
		if current.Active == providerID {
			current.Active = ""

			cleared, saveErr := s.deps.Settings.SaveExtraction(ctx, current)
			if saveErr != nil {
				s.writeClassified(ctx, w, saveErr)

				return
			}

			current = cleared
		}

		httpx.WriteJSON(w, http.StatusOK, toExtractionResponse(current))

		return
	}

	updated, err := applyExtractionPatch(current, providerID, spec, request, true)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	saved, err := s.deps.Settings.SaveExtraction(ctx, updated)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toExtractionResponse(saved))
}

func applyExtractionPatch(
	current entity.Extraction,
	providerID string,
	spec entity.ExtractionProviderSpec,
	request extractionPatchRequest,
	activate bool,
) (entity.Extraction, error) {
	entry, _ := current.Provider(providerID)

	if request.APIKey != nil {
		entry.APIKey = strings.TrimSpace(*request.APIKey)
	}

	if entry.APIKey == "" {
		return entity.Extraction{}, entity.ErrExtractionKey
	}

	if request.SchemaID != nil {
		entry.SchemaID = strings.TrimSpace(*request.SchemaID)
	}

	if request.Model != nil {
		entry.Model = strings.TrimSpace(*request.Model)
	}

	if spec.RequiresModel() {
		if entry.Model == "" {
			return entity.Extraction{}, entity.ErrExtractionModel
		}

		entry.SchemaID = ""
	} else {
		entry.Model = ""

		if spec.Kind == entity.ExtractionKindSnapToJSON && entry.SchemaID == "" {
			return entity.Extraction{}, entity.ErrExtractionSchema
		}
	}

	if current.Providers == nil {
		current.Providers = map[string]entity.ExtractionProvider{}
	}

	current.Providers[providerID] = entry
	if activate {
		current.Active = providerID
	}

	return current, nil
}

// @Summary     Remove a saved extraction provider
// @Description Root credential only. Clears one saved provider (or every provider when `provider` is omitted) and clears `active` when the removed provider was active. Refuses while a capture is still waiting for that provider to answer, because its credential is needed to finish the poll.
// @Tags        settings
// @Param       provider query string false "provider id to remove; omit to remove every saved provider"
// @Produce     json
// @Success     200 {object} extractionResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/extraction [delete]
func (s *Server) DeleteExtraction(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Extraction.Delete")
	defer endSpan()

	request, ok := bindQueryOrFail[extractionDeleteRequest](w, r)
	if !ok {
		return
	}

	providerID := strings.TrimSpace(request.Provider)
	if providerID != "" {
		if _, known := entity.ExtractionProviderByID(providerID); !known {
			s.writeClassified(ctx, w, entity.ErrExtractionProviderUnknown)

			return
		}
	}

	if busy, err := s.extractionRailBusy(ctx, providerID); err != nil {
		s.writeClassified(ctx, w, err)

		return
	} else if busy {
		s.writeClassified(ctx, w, entity.ErrExtractionProviderInUse)

		return
	}

	cleared, err := s.deps.Settings.ClearExtractionProvider(ctx, providerID)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toExtractionResponse(cleared))
}

func (s *Server) extractionRailBusy(ctx context.Context, providerID string) (bool, error) {
	if s.deps.Captures == nil {
		return false, nil
	}

	if providerID != "" {
		return s.deps.Captures.AnyExtractingOnRail(ctx, providerID)
	}

	for _, spec := range entity.ExtractionProviderSpecs() {
		busy, err := s.deps.Captures.AnyExtractingOnRail(ctx, spec.ID)
		if err != nil || busy {
			return busy, err
		}
	}

	return false, nil
}

func toExtractionResponse(config entity.Extraction) extractionResponse {
	normalized := config.Normalize()
	response := extractionResponse{Active: normalized.Active}

	for _, spec := range entity.ExtractionProviderSpecs() {
		provider, saved := normalized.Provider(spec.ID)

		response.Providers = append(response.Providers, extractionProviderResponse{
			ID:       spec.ID,
			Label:    spec.Label,
			Kind:     spec.Kind,
			Models:   spec.Models,
			Media:    spec.Media,
			Saved:    saved,
			Active:   normalized.Active == spec.ID,
			SchemaID: provider.SchemaID,
			Model:    provider.Model,
		})
	}

	return response
}
