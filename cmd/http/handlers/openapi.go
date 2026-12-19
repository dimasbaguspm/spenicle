package handlers

import (
	_ "embed"
	"net/http"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

//go:embed openapi.json
var openAPIDocument []byte

// @Summary     Serve the published OpenAPI document
// @Description The generated OpenAPI 3.1 document for every route in this build, served without a credential so an agent can discover the API before it holds a token. The document is the same `openapi.json` shipped at the repository root; it includes this route and its own response.
// @Tags        system
// @Produce     json
// @Success     200 {object} object
// @Router      /api/openapi.json [get]
func (s *Server) OpenAPI(w http.ResponseWriter, r *http.Request) {
	_, endSpan := telemetry.StartSpan(r.Context(), "Handler.OpenAPI.Get")
	defer endSpan()

	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.WriteHeader(http.StatusOK)

	if r.Method != http.MethodHead {
		//nolint:gosec // the bytes are this build's generated OpenAPI document, never user input
		_, _ = w.Write(openAPIDocument)
	}
}
