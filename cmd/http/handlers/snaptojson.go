package handlers

import (
	"context"
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type snapToJSONResponse struct {
	Enabled  bool   `json:"enabled"`
	SchemaID string `json:"schema_id,omitempty"`
}

type snapToJSONPatchRequest struct {
	APIKey   *string `json:"api_key"   validate:"omitempty,min=1,max=1024"`
	SchemaID *string `json:"schema_id" validate:"omitempty,min=1,max=64"`
}

func (s *Server) extractionConfigured(ctx context.Context) (bool, error) {
	config, err := s.deps.Settings.LoadExtraction(ctx)
	if err != nil {
		return false, err
	}

	return config.Enabled(), nil
}

// @Summary     The SnapToJSON receipt-reading configuration
// @Description Root credential only. Reports whether receipt reading is configured and its saved schema_id when present. The API key never leaves the sealed settings row and is never echoed here or anywhere else.
// @Tags        settings
// @Produce     json
// @Success     200 {object} snapToJSONResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/snaptojson [get]
func (s *Server) GetSnapToJSON(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.SnapToJSON.Get")
	defer endSpan()

	config, err := s.deps.Settings.LoadSnapToJSON(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toSnapToJSONResponse(config))
}

// @Summary     Save the SnapToJSON receipt-reading configuration
// @Description Root credential only. Saves or replaces the API key and schema_id and turns receipt reading on. Both are required; an empty value is refused, and use DELETE to turn receipt reading off. The response reports the enabled state and schema_id only, never the key.
// @Tags        settings
// @Accept      json
// @Param       body body snapToJSONPatchRequest true "the request body"
// @Produce     json
// @Success     200 {object} snapToJSONResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/snaptojson [patch]
func (s *Server) PatchSnapToJSON(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.SnapToJSON.Patch")
	defer endSpan()

	var request snapToJSONPatchRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	if request.APIKey == nil && request.SchemaID == nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "empty_patch", "nothing to change")

		return
	}

	config := entity.SnapToJSON{}
	if request.APIKey != nil {
		config.APIKey = *request.APIKey
	}

	if request.SchemaID != nil {
		config.SchemaID = *request.SchemaID
	}

	saved, err := s.deps.Settings.SaveSnapToJSON(ctx, config)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toSnapToJSONResponse(saved))
}

// @Summary     Turn SnapToJSON receipt reading off
// @Description Root credential only. Clears the saved key; captures stay manual until a key is saved again.
// @Tags        settings
// @Produce     json
// @Success     200 {object} snapToJSONResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/settings/snaptojson [delete]
func (s *Server) DeleteSnapToJSON(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.SnapToJSON.Delete")
	defer endSpan()

	busy, err := s.extractionRailBusy(ctx, entity.ExtractionProviderSnapToJSON)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if busy {
		s.writeClassified(ctx, w, entity.ErrExtractionProviderInUse)

		return
	}

	if err := s.deps.Settings.ClearSnapToJSON(ctx); err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toSnapToJSONResponse(entity.DefaultSnapToJSON()))
}

func toSnapToJSONResponse(config entity.SnapToJSON) snapToJSONResponse {
	return snapToJSONResponse{Enabled: config.Enabled(), SchemaID: config.SchemaID}
}
