package handlers

import (
	"context"
	"net/http"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const (
	integrationCapabilityReading = "receipt_reading"
	integrationCapabilityChat    = "ai_chat"
)

type integrationCapabilityResponse struct {
	Provider string `json:"provider,omitempty"`
	Enabled  bool   `json:"enabled"`
}

type integrationProviderResponse struct {
	ID       string   `json:"id"`
	Label    string   `json:"label"`
	Kind     string   `json:"kind"`
	Models   []string `json:"models"`
	Media    []string `json:"media"`
	Saved    bool     `json:"saved"`
	SchemaID string   `json:"schema_id,omitempty"`
	Model    string   `json:"model,omitempty"`
	UsedBy   []string `json:"used_by"`
}

type integrationsResponse struct {
	ReceiptReading integrationCapabilityResponse `json:"receipt_reading"`
	AIChat         integrationCapabilityResponse `json:"ai_chat"`
	Providers      []integrationProviderResponse `json:"providers"`
}

type integrationsPatchRequest struct {
	ReceiptReading *string `json:"receipt_reading,omitempty" validate:"omitempty,max=64"`
	AIChat         *string `json:"ai_chat,omitempty"         validate:"omitempty,max=64"`
	Provider       string  `json:"provider,omitempty"        validate:"omitempty,max=64"`
	APIKey         *string `json:"api_key,omitempty"         validate:"omitempty,max=1024"`
	SchemaID       *string `json:"schema_id,omitempty"       validate:"omitempty,max=64"`
	Model          *string `json:"model,omitempty"           validate:"omitempty,max=200"`
}

// @Summary     The external integrations: receipt reading and AI chat
// @Description Root credential only. Reports which provider powers receipt reading, which provider powers the built-in AI chat, and every provider's saved key state, model, schema_id and which capabilities use it. Keys are never echoed. The two capabilities select independently and share the saved provider keys.
// @Tags        settings
// @Produce     json
// @Success     200 {object} integrationsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/integrations [get]
func (s *Server) GetIntegrations(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Integrations.Get")
	defer endSpan()

	response, err := s.buildIntegrationsResponse(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, response)
}

// @Summary     Set one integration provider, save a provider key, or both
// @Description Root credential only. Send one action: `{receipt_reading:"<id>"}` or `{receipt_reading:""}` to select or turn off the receipt-reading provider (SnapToJSON or any OpenAI-compatible provider); `{ai_chat:"<id>"}` or `{ai_chat:""}` to select or turn off the AI-chat provider (only OpenAI-compatible providers); or `{provider:"<id>", api_key?, schema_id?, model?}` to save a provider's credentials without changing either selection. A key and its model/schema are shared by both capabilities. Keys are never echoed.
// @Tags        settings
// @Accept      json
// @Param       body body integrationsPatchRequest true "one capability selection or a provider credentials save"
// @Produce     json
// @Success     200 {object} integrationsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/integrations [patch]
func (s *Server) PatchIntegrations(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Integrations.Patch")
	defer endSpan()

	var request integrationsPatchRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	actions := 0
	if request.ReceiptReading != nil {
		actions++
	}

	if request.AIChat != nil {
		actions++
	}

	if strings.TrimSpace(request.Provider) != "" {
		actions++
	}

	if actions != 1 {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput,
			"send exactly one of receipt_reading, ai_chat or provider")

		return
	}

	var err error

	switch {
	case request.ReceiptReading != nil:
		err = s.setReadingProvider(ctx, *request.ReceiptReading)
	case request.AIChat != nil:
		_, err = s.deps.Settings.SaveAssistant(ctx, strings.TrimSpace(*request.AIChat))
	default:
		err = s.saveIntegrationProvider(ctx, request)
	}

	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	response, err := s.buildIntegrationsResponse(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, response)
}

// @Summary     Remove one saved integration provider or every saved provider
// @Description Root credential only. Clears the provider key(s) and turns off every capability that selected a removed provider. Refuses while a capture still waits on that provider to finish extraction.
// @Tags        settings
// @Param       provider query string false "provider id to remove; omit to remove every saved provider"
// @Produce     json
// @Success     200 {object} integrationsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/integrations [delete]
func (s *Server) DeleteIntegrations(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Integrations.Delete")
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

	if _, err := s.deps.Settings.ClearExtractionProvider(ctx, providerID); err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	response, err := s.buildIntegrationsResponse(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, response)
}

func (s *Server) setReadingProvider(ctx context.Context, raw string) error {
	current, err := s.deps.Settings.LoadExtraction(ctx)
	if err != nil {
		return err
	}

	providerID := strings.TrimSpace(raw)
	if providerID == "" {
		current.Active = ""

		_, err = s.deps.Settings.SaveExtraction(ctx, current.Normalize())

		return err
	}

	spec, known := entity.ExtractionProviderByID(providerID)
	if !known {
		return entity.ErrExtractionProviderUnknown
	}

	provider, saved := current.Provider(providerID)
	if !saved || provider.APIKey == "" {
		return entity.ErrExtractionKey
	}

	if spec.RequiresModel() && provider.Model == "" {
		return entity.ErrExtractionModel
	}

	if spec.Kind == entity.ExtractionKindSnapToJSON && provider.SchemaID == "" {
		return entity.ErrExtractionSchema
	}

	current.Active = providerID

	_, err = s.deps.Settings.SaveExtraction(ctx, current.Normalize())

	return err
}

func (s *Server) saveIntegrationProvider(ctx context.Context, request integrationsPatchRequest) error {
	providerID := strings.TrimSpace(request.Provider)

	spec, known := entity.ExtractionProviderByID(providerID)
	if !known {
		return entity.ErrExtractionProviderUnknown
	}

	current, err := s.deps.Settings.LoadExtraction(ctx)
	if err != nil {
		return err
	}

	updated, err := applyExtractionPatch(current, providerID, spec, extractionPatchRequest{
		Provider: providerID,
		APIKey:   request.APIKey,
		SchemaID: request.SchemaID,
		Model:    request.Model,
	}, false)
	if err != nil {
		return err
	}

	_, err = s.deps.Settings.SaveExtraction(ctx, updated)

	return err
}

func (s *Server) buildIntegrationsResponse(ctx context.Context) (integrationsResponse, error) {
	extraction, err := s.deps.Settings.LoadExtraction(ctx)
	if err != nil {
		return integrationsResponse{}, err
	}

	assistant, err := s.deps.Settings.LoadAssistant(ctx)
	if err != nil {
		return integrationsResponse{}, err
	}

	response := integrationsResponse{
		ReceiptReading: integrationCapabilityResponse{
			Provider: extraction.Active,
			Enabled:  extraction.Enabled(),
		},
		AIChat:    integrationCapabilityResponse{Provider: assistant.Provider},
		Providers: make([]integrationProviderResponse, 0, len(entity.ExtractionProviderSpecs())),
	}

	for _, spec := range entity.ExtractionProviderSpecs() {
		provider, saved := extraction.Provider(spec.ID)
		usable := saved && provider.APIKey != ""

		usedBy := make([]string, 0, 2)
		if extraction.Active == spec.ID && usable {
			usedBy = append(usedBy, integrationCapabilityReading)
		}

		if spec.Kind == entity.ExtractionKindOpenAICompatible &&
			assistant.Provider == spec.ID && usable && provider.Model != "" {
			usedBy = append(usedBy, integrationCapabilityChat)
			response.AIChat.Enabled = true
		}

		response.Providers = append(response.Providers, integrationProviderResponse{
			ID:       spec.ID,
			Label:    spec.Label,
			Kind:     spec.Kind,
			Models:   spec.Models,
			Media:    spec.Media,
			Saved:    saved,
			SchemaID: provider.SchemaID,
			Model:    provider.Model,
			UsedBy:   usedBy,
		})
	}

	return response, nil
}
