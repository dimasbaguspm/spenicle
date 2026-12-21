package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type payeeCreateRequest struct {
	Name               string           `json:"name"                 validate:"required,max=80"`
	DefaultAccountRef  string           `json:"default_account_ref"  pattern:"^[0-9a-f]{32}$"   validate:"omitempty,ref"`
	DefaultCategoryRef string           `json:"default_category_ref" pattern:"^[0-9a-f]{32}$"   validate:"omitempty,ref"`
	LatE6              *int64           `example:"-6281234"          json:"lat_e6,omitempty"    validate:"omitempty,min=-90000000,max=90000000"`
	LngE6              *int64           `example:"10681234"          json:"lng_e6,omitempty"    validate:"omitempty,min=-180000000,max=180000000"`
	Metadata           *json.RawMessage `json:"metadata,omitempty"   swaggertype:"object"`
}

type payeePatchRequest struct {
	Name               *string          `json:"name,omitempty"                 validate:"omitempty,max=80"`
	LatE6              *int64           `json:"lat_e6,omitempty"               validate:"omitempty,min=-90000000,max=90000000"`
	LngE6              *int64           `json:"lng_e6,omitempty"               validate:"omitempty,min=-180000000,max=180000000"`
	ClearPlace         *bool            `json:"clear_place,omitempty"`
	DefaultAccountRef  *string          `json:"default_account_ref,omitempty"  pattern:"^[0-9a-f]{32}$"                          validate:"omitempty,ref"`
	DefaultCategoryRef *string          `json:"default_category_ref,omitempty" pattern:"^[0-9a-f]{32}$"                          validate:"omitempty,ref"`
	Metadata           *json.RawMessage `json:"metadata,omitempty"             swaggertype:"object"`
	Archived           *bool            `json:"archived,omitempty"`
}

type payeeResponse struct {
	Ref                string          `json:"ref"                            pattern:"^[0-9a-f]{32}$"`
	Name               string          `json:"name"`
	DefaultAccountRef  string          `json:"default_account_ref,omitempty"  pattern:"^[0-9a-f]{32}$"`
	DefaultCategoryRef string          `json:"default_category_ref,omitempty" pattern:"^[0-9a-f]{32}$"`
	LatE6              *int64          `format:"int64"                        json:"lat_e6,omitempty"`
	LngE6              *int64          `format:"int64"                        json:"lng_e6,omitempty"`
	Metadata           json.RawMessage `json:"metadata,omitempty"             swaggertype:"object"`
	Archived           bool            `json:"archived"`
	CreatedAt          string          `format:"date-time"                    json:"created_at"`
}

// @Summary     Create a payee with optional defaults
// @Description The default account and category prefill a capture approval; both must name an existing row.
// @Tags        payees
// @Accept      json
// @Param       body body payeeCreateRequest true "the request body"
// @Produce     json
// @Success     201 {object} payeeResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody "unknown_reference"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/payees [post]
func (s *Server) CreatePayee(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Payees.Post")
	defer endSpan()

	var request payeeCreateRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	metadata, metaErr := metadataOf(request.Metadata)
	if metaErr != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, metaErr.Error())

		return
	}

	payee := entity.Payee{Name: request.Name, Metadata: metadata}

	if !placeOf(w, request.LatE6, request.LngE6, &payee) {
		return
	}

	if !s.fillPayeeRefs(ctx, w, &payee, request.DefaultAccountRef, request.DefaultCategoryRef) {
		return
	}

	created, err := s.deps.Payees.CreatePayee(ctx, payee)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusCreated, toPayeeResponse(created))
}

// @Summary     Rename, re-default or archive a payee
// @Description Absolute values only; `archived: true` hides the payee from a prefill without deleting it. A payee still used by an active, paused or suggested recurring rule cannot be archived (`409 in_use`).
// @Tags        payees
// @Accept      json
// @Param       body body payeePatchRequest true "the request body"
// @Produce     json
// @Param       ref path string true "32 lowercase hex ref"
// @Success     200 {object} payeeResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "duplicate, in_use"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/payees/{ref} [patch]
func (s *Server) PatchPayee(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Payees.Patch")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	var request payeePatchRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	payee, found, err := s.deps.Payees.PayeeByRef(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if !found {
		httpx.WriteError(w, http.StatusNotFound, "not_found", "no payee "+path.Ref)

		return
	}

	if request.Name != nil {
		payee.Name = *request.Name
	}

	if request.Metadata != nil {
		metadata, metaErr := metadataOf(request.Metadata)
		if metaErr != nil {
			httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, metaErr.Error())

			return
		}

		payee.Metadata = metadata
	}

	if !applyPlace(w, request, &payee) {
		return
	}

	if request.Archived != nil {
		payee.ArchivedAt = archivedAt(*request.Archived)
	}

	if !s.applyPayeeDefaults(ctx, w, &payee, request) {
		return
	}

	updated, err := s.deps.Payees.UpdatePayee(ctx, payee)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toPayeeResponse(updated))
}

// applyPayeeDefaults moves whichever defaults the body names, and refuses one that points at an
// account nobody owns.
func (s *Server) applyPayeeDefaults(
	ctx context.Context,
	w http.ResponseWriter,
	payee *entity.Payee,
	request payeePatchRequest,
) bool {
	if request.DefaultAccountRef != nil &&
		!s.fillPayeeRefs(ctx, w, payee, *request.DefaultAccountRef, "") {
		return false
	}

	if request.DefaultCategoryRef != nil &&
		!s.fillPayeeRefs(ctx, w, payee, "", *request.DefaultCategoryRef) {
		return false
	}

	return true
}

func (s *Server) fillPayeeRefs(
	ctx context.Context,
	w http.ResponseWriter,
	payee *entity.Payee,
	accountRef, categoryRef string,
) bool {
	if accountRef != "" {
		if _, found, err := s.deps.Accounts.AccountByRef(ctx, accountRef); err != nil || !found {
			httpx.WriteError(w, http.StatusUnprocessableEntity, "unknown_reference",
				"no account "+accountRef)

			return false
		}

		payee.DefaultAccountRef = accountRef
	}

	if categoryRef != "" {
		if !s.categoryAccount(ctx, w, categoryRef) {
			return false
		}

		payee.DefaultCategoryRef = categoryRef
	}

	return true
}

func toPayeeResponse(payee entity.Payee) payeeResponse {
	return payeeResponse{
		Ref:                payee.Ref,
		Name:               payee.Name,
		DefaultAccountRef:  payee.DefaultAccountRef,
		DefaultCategoryRef: payee.DefaultCategoryRef,
		LatE6:              payee.LatE6,
		LngE6:              payee.LngE6,
		Metadata:           metadataValue(payee.Metadata),
		Archived:           payee.ArchivedAt != nil,
		CreatedAt:          payee.CreatedAt.Format(time.RFC3339),
	}
}

// applyPlace reads the body's instruction about the point: leave it, move it, or forget it. Two of
// those at once is a client that disagrees with itself, so it is refused rather than guessed at.
func applyPlace(w http.ResponseWriter, request payeePatchRequest, payee *entity.Payee) bool {
	clearing := request.ClearPlace != nil && *request.ClearPlace
	moving := request.LatE6 != nil || request.LngE6 != nil

	if clearing && moving {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_request",
			"clear_place cannot travel with a point")

		return false
	}

	if clearing {
		payee.LatE6, payee.LngE6 = nil, nil

		return true
	}

	return placeOf(w, request.LatE6, request.LngE6, payee)
}

// placeOf writes a point onto a payee, or refuses the request. A point is a pair: half of one is a
// client bug, and three hundred and sixty degrees of latitude is not a place.
func placeOf(w http.ResponseWriter, latE6, lngE6 *int64, payee *entity.Payee) bool {
	if latE6 == nil && lngE6 == nil {
		return true
	}

	if latE6 == nil || lngE6 == nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_request",
			"a place is a pair: send lat_e6 and lng_e6 together")

		return false
	}

	payee.LatE6, payee.LngE6 = latE6, lngE6

	return true
}

// @Summary     Every payee with its default accounts
// @Description Newest first, paged by cursor.
// @Tags        payees
// @Produce     json
// @Param       query query string false "substring of the name"
// @Param       refs query string false "payee refs, comma-separated"
// @Param       archived query string false "true only archived, false only live"
// @Param       cursor query string false "return payees after this ref"
// @Param       limit query int false "max 200, default 50"
// @Success     200 {object} object{payees=[]payeeResponse,meta=list.Meta}
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/payees [get]
func (s *Server) ListPayees(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Payees.List")
	defer endSpan()

	filter, ok := bindListParams(w, r, s.location, payeeFilter)
	if !ok {
		return
	}

	writeList(
		ctx, w, s, "payees", filter.Limit,
		func() ([]entity.Payee, error) { return s.deps.Payees.ListPayees(ctx, filter) },
		func(payee entity.Payee) string { return payee.Ref },
		toPayeeResponse,
	)
}
