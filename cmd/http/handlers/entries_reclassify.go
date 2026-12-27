package handlers

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

type reclassifyRequest struct {
	Refs        []string `json:"refs"         validate:"required,min=1,max=200,dive,ref"`
	CategoryRef string   `json:"category_ref" pattern:"^[0-9a-f]{32}$"                   validate:"required,ref"`
}

type reclassifyResponse struct {
	Updated     int    `json:"updated"`
	CategoryRef string `json:"category_ref" pattern:"^[0-9a-f]{32}$"`
}

// @Summary     Move a batch of entries to one category
// @Description One transaction for the whole batch: every live entry in `refs` has its expense/income postings repointed at `category_ref`, keeping the amounts and the other legs unchanged. A ref that belongs to a reversal pair, an unknown ref, or a category that is archived or not expense/income refuses the whole batch.
// @Tags        entries
// @Accept      json
// @Param       body body reclassifyRequest true "the refs and the target category"
// @Produce     json
// @Success     200 {object} reclassifyResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "invalid_state"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/entries/reclassify [post]
func (s *Server) ReclassifyEntries(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Entries.Reclassify")
	defer endSpan()

	var request reclassifyRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	updated, err := s.deps.Ledger.Reclassify(ctx, request.Refs, request.CategoryRef)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, reclassifyResponse{
		Updated:     updated,
		CategoryRef: request.CategoryRef,
	})
}
