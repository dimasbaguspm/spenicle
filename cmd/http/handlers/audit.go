package handlers

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/list"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type auditQuery struct {
	pageQuery

	EntityKind string `query:"entity_kind" validate:"omitempty,auditkind"`
	EntityRef  string `query:"entity_ref"  validate:"omitempty,max=64"`
	Action     string `query:"action"      validate:"omitempty,auditaction"`
	ActorKind  string `query:"actor_kind"  validate:"omitempty,auditactor"`
	ActorRef   string `query:"actor_ref"   validate:"omitempty,ref"`
	From       string `query:"from"        validate:"omitempty,momentstr"`
	To         string `query:"to"          validate:"omitempty,momentstr"`
}

type auditResponse struct {
	Ref        string          `json:"ref"                  pattern:"^[0-9a-f]{32}$"`
	EntityKind string          `json:"entity_kind"`
	EntityRef  string          `json:"entity_ref,omitempty"`
	Action     string          `json:"action"`
	ActorKind  string          `json:"actor_kind"`
	ActorRef   string          `json:"actor_ref,omitempty"  pattern:"^[0-9a-f]{32}$"`
	From       json.RawMessage `json:"from,omitempty"       swaggertype:"object"`
	To         json.RawMessage `json:"to,omitempty"         swaggertype:"object"`
	At         string          `format:"date-time"          json:"at"`
}

// @Summary     The journal: what changed, who changed it
// @Description Append-only and newest first. `payload` carries the recorded shape of the change; a ref is never resolved to a name.
// @Tags        audit
// @Produce     json
// @Param       entity_kind query string false "the table kind"
// @Param       entity_ref query string false "one row's ref"
// @Param       action query string false "created, updated, reversed, revoked and friends"
// @Param       actor_kind query string false "user or worker"
// @Param       actor_ref query string false "one credential's ref: what this token or this session did"
// @Param       from query string false "window start"
// @Param       to query string false "window end"
// @Param       cursor query string false "return rows after this ref"
// @Param       limit query int false "max 200, default 50"
// @Success     200 {object} object{audit=[]auditResponse,limit=int,has_more=bool,next_cursor=string}
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/audit [get]
func (s *Server) ListAudit(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Audit.List")
	defer endSpan()

	query, ok := bindQueryOrFail[auditQuery](w, r)
	if !ok {
		return
	}

	filter, err := auditFilterOf(query, s.location)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_request", err.Error())

		return
	}

	writeList(
		ctx, w, s, "audit", filter.Limit,
		func() ([]entity.Audit, error) { return s.deps.Audit.ListAudit(ctx, filter) },
		func(record entity.Audit) string { return record.Ref },
		toAuditResponse,
	)
}

func auditFilterOf(query auditQuery, loc *time.Location) (entity.AuditFilter, error) {
	filter := entity.AuditFilter{
		EntityKind: query.EntityKind,
		EntityRef:  query.EntityRef,
		Action:     query.Action,
		ActorKind:  query.ActorKind,
		ActorRef:   query.ActorRef,
		Cursor:     query.Cursor,
		Limit:      list.ClampLimit(query.Limit),
	}

	if query.From != "" {
		from, err := validating.Moment(query.From, "from", loc)
		if err != nil {
			return entity.AuditFilter{}, err
		}

		filter.From = from
	}

	if query.To != "" {
		to, err := validating.MomentEnd(query.To, "to", loc)
		if err != nil {
			return entity.AuditFilter{}, err
		}

		filter.To = to
	}

	return filter, nil
}

func toAuditResponse(record entity.Audit) auditResponse {
	out := auditResponse{
		Ref:        record.Ref,
		EntityKind: record.EntityKind,
		EntityRef:  record.EntityRef,
		Action:     record.Action,
		ActorKind:  record.ActorKind,
		ActorRef:   record.ActorRef,
		At:         record.At.Format(constant.TimestampLayout),
	}

	if json.Valid([]byte(record.FromJSON)) {
		out.From = json.RawMessage(record.FromJSON)
	}

	if json.Valid([]byte(record.ToJSON)) {
		out.To = json.RawMessage(record.ToJSON)
	}

	return out
}
