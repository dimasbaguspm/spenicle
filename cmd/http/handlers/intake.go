package handlers

import (
	"context"
	"net/http"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/list"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
)

type watchRequest struct {
	Kind    string `json:"kind"              validate:"required,oneof=sender subject"`
	Pattern string `json:"pattern"           validate:"required,max=200"`
	Enabled *bool  `json:"enabled,omitempty"`
}

type intakeConfigRequest struct {
	Enabled   bool           `json:"enabled"`
	Watchlist []watchRequest `json:"watchlist" validate:"max=50,dive"`
}

type watchResponse struct {
	Kind    string `json:"kind"`
	Pattern string `json:"pattern"`
	Enabled bool   `json:"enabled"`
}

type intakeConfigResponse struct {
	Enabled   bool            `json:"enabled"`
	Watchlist []watchResponse `json:"watchlist"`
}

type intakeResultResponse struct {
	Indexed   int `json:"indexed"`
	Captured  int `json:"captured"`
	Skipped   int `json:"skipped"`
	Failed    int `json:"failed"`
	Unchanged int `json:"unchanged"`
}

type mailMessageQuery struct {
	pageQuery

	Status string `query:"status" validate:"omitempty,oneof=captured skipped failed gone"`
	Source string `query:"source" validate:"omitempty,oneof=gmail"`
	Search string `query:"q"      validate:"omitempty,max=100"`
	From   string `query:"from"   validate:"omitempty,max=200"`
	Watch  string `query:"watch"  validate:"omitempty,max=200"`
	Since  string `query:"since"  validate:"omitempty"`
}

func (query mailMessageQuery) filter(loc *time.Location) (entity.MailMessageFilter, error) {
	filter := entity.MailMessageFilter{
		Status: query.Status,
		Source: query.Source,
		Search: query.Search,
		From:   query.From,
		Watch:  query.Watch,
		Cursor: query.Cursor,
		Limit:  list.ClampLimit(query.Limit),
	}

	if query.Since == "" {
		return filter, nil
	}

	since, err := validating.Moment(query.Since, "since", loc)
	if err != nil {
		return entity.MailMessageFilter{}, err
	}

	filter.Since = since

	return filter, nil
}

type mailWatchResponse struct {
	Kind    string `json:"kind"`
	Pattern string `json:"pattern"`
}

type mailMessageResponse struct {
	Ref             string             `json:"ref"                         pattern:"^[0-9a-f]{32}$"`
	Source          string             `json:"source"`
	Handle          string             `json:"handle"`
	ThreadRef       string             `json:"thread_ref,omitempty"`
	MessageIDHeader string             `json:"message_id_header,omitempty"`
	Subject         string             `json:"subject"`
	FromAddress     string             `json:"from_address"`
	FromName        string             `json:"from_name,omitempty"`
	Snippet         string             `json:"snippet"`
	Watch           *mailWatchResponse `json:"watch,omitempty"`
	ReceivedAt      string             `format:"date-time"                 json:"received_at"`
	ObservedAt      string             `format:"date-time"                 json:"observed_at"`
	Status          string             `json:"status"`
	SkipReason      string             `json:"skip_reason,omitempty"`
	CaptureRef      string             `json:"capture_ref,omitempty"       pattern:"^[0-9a-f]{32}$"`
	SupersededBy    string             `json:"superseded_by,omitempty"     pattern:"^[0-9a-f]{32}$"`
	LastSyncedAt    string             `format:"date-time"                 json:"last_synced_at,omitempty"`
}

type mailMessageDetailResponse struct {
	Ref              string                  `json:"ref"                         pattern:"^[0-9a-f]{32}$"`
	Source           string                  `json:"source"`
	Handle           string                  `json:"handle"`
	ThreadRef        string                  `json:"thread_ref,omitempty"`
	MessageIDHeader  string                  `json:"message_id_header,omitempty"`
	ProviderRevision string                  `json:"provider_revision,omitempty"`
	Subject          string                  `json:"subject"`
	FromAddress      string                  `json:"from_address"`
	FromName         string                  `json:"from_name,omitempty"`
	Snippet          string                  `json:"snippet"`
	Body             string                  `json:"body"`
	ReceivedAt       string                  `format:"date-time"                 json:"received_at"`
	ObservedAt       string                  `format:"date-time"                 json:"observed_at"`
	Status           string                  `json:"status"`
	SkipReason       string                  `json:"skip_reason,omitempty"`
	Watch            *mailWatchResponse      `json:"watch,omitempty"`
	Attempts         int                     `json:"attempts"`
	LastError        string                  `json:"last_error,omitempty"`
	CaptureRef       string                  `json:"capture_ref,omitempty"       pattern:"^[0-9a-f]{32}$"`
	SupersededBy     string                  `json:"superseded_by,omitempty"     pattern:"^[0-9a-f]{32}$"`
	LastSyncedAt     string                  `format:"date-time"                 json:"last_synced_at,omitempty"`
	ContentPurgedAt  string                  `format:"date-time"                 json:"content_purged_at,omitempty"`
	Attachment       *mailAttachmentResponse `json:"attachment,omitempty"`
}

type mailAttachmentResponse struct {
	Filename    string `json:"filename"`
	ContentType string `json:"content_type"`
	Bytes       int64  `json:"bytes"`
}

// @Summary     The watchlist and whether the mailbox is polled
// @Description The watchlist is what the poll searches for; polling is only on when it is not empty. Credentials stay sealed.
// @Tags        intake
// @Produce     json
// @Success     200 {object} intakeConfigResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/intake [get]
func (s *Server) GetIntakeConfig(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Intake.GetConfig")
	defer endSpan()

	config, err := s.deps.Intake.Config(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toIntakeResponse(config))
}

// @Summary     Replace the watchlist and turn polling on or off
// @Description Absolute values only: the whole watchlist is replaced. Enabling needs at least one watch, because an empty watchlist polls nothing.
// @Tags        intake
// @Accept      json
// @Param       body body intakeConfigRequest true "the request body"
// @Produce     json
// @Success     200 {object} intakeConfigResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/intake [patch]
func (s *Server) PatchIntakeConfig(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Intake.PatchConfig")
	defer endSpan()

	var request intakeConfigRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	config, err := s.deps.Intake.Configure(ctx, intake.Config{
		Enabled:   request.Enabled,
		Watchlist: toWatches(request.Watchlist),
	})
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toIntakeResponse(config))
}

// @Summary     Poll the mailbox now
// @Description The same path the worker runs. Only the watchlist is searched; every unseen mail is stored, and one that matches becomes a capture.
// @Tags        intake
// @Produce     json
// @Success     200 {object} intakeResultResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/intake/run [post]
func (s *Server) RunIntake(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Intake.Run")
	defer endSpan()

	result, err := s.deps.Intake.Poll(ctx, time.Now().UTC())
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, intakeResultResponse{
		Indexed:   result.Indexed,
		Captured:  result.Captured,
		Skipped:   result.Skipped,
		Failed:    result.Failed,
		Unchanged: result.Unchanged,
	})
}

// @Summary     Every mail the watchlist brought in
// @Description Newest first. `q` searches the subject, the sender and the body; a body past its retention window is gone from search but the row stays.
// @Tags        intake
// @Produce     json
// @Param       status query string false "captured, skipped, failed or gone"
// @Param       source query string false "gmail"
// @Param       q      query string false "subject, sender or body text"
// @Param       from   query string false "sender address or display name"
// @Param       watch  query string false "the watch pattern that brought it in"
// @Param       since  query string false "received on or after this day"
// @Param       cursor query string false "return messages after this ref"
// @Param       limit  query int    false "max 200, default 50"
// @Success     200 {object} object{messages=[]mailMessageResponse,meta=list.Meta}
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/intake/messages [get]
func (s *Server) ListIntakeMessages(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Intake.ListMessages")
	defer endSpan()

	query, ok := bindQueryOrFail[mailMessageQuery](w, r)
	if !ok {
		return
	}

	filter, err := query.filter(s.location)
	if err != nil {
		writeInvalid(w, err)

		return
	}

	writeList(ctx, w, s, "messages", filter.Limit,
		func() ([]entity.MailMessage, error) { return s.deps.Intake.Messages(ctx, filter) },
		func(message entity.MailMessage) string { return message.Ref },
		toMailMessageResponse,
	)
}

// @Summary     One mail and the capture it produced
// @Description The body is the capped plaintext the poll stored; a mail whose retention window passed answers with `content_purged_at` and no body.
// @Tags        intake
// @Produce     json
// @Param       ref path string true "message ref"
// @Success     200 {object} mailMessageDetailResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/intake/messages/{ref} [get]
func (s *Server) GetIntakeMessage(w http.ResponseWriter, r *http.Request) {
	s.serveIntakeMessage(w, r, "Handler.Intake.GetMessage", s.deps.Intake.MessageByRef)
}

// @Summary     Re-read one message from the provider
// @Description Re-runs the sync for one handle; a superseded message stays in the listing.
// @Tags        intake
// @Produce     json
// @Param       ref path string true "message ref"
// @Success     200 {object} mailMessageDetailResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/intake/messages/{ref}/refresh [post]
func (s *Server) RefreshIntakeMessage(w http.ResponseWriter, r *http.Request) {
	s.serveIntakeMessage(w, r, "Handler.Intake.RefreshMessage",
		func(ctx context.Context, ref string) (entity.MailMessage, bool, error) {
			message, err := s.deps.Intake.Refresh(ctx, ref, time.Now().UTC())

			return message, err == nil, err
		})
}

// @Summary     Turn a stored mail into a capture now
// @Description Idempotent: a mail that already became a capture answers its own row, and the dedupe key is the one a poll uses. A mail with no words is refused, because there is nothing to read.
// @Tags        intake
// @Produce     json
// @Param       ref path string true "message ref"
// @Success     200 {object} mailMessageDetailResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody "nothing_to_capture"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/intake/messages/{ref}/capture [post]
func (s *Server) CaptureIntakeMessage(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Intake.CaptureMessage")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	message, err := s.deps.Intake.Capture(ctx, path.Ref, time.Now().UTC())
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	response := toMailMessageDetailResponse(message)

	if artifact, ok := s.mailAttachment(ctx, message); ok {
		response.Attachment = &artifact
	}

	httpx.WriteJSON(w, http.StatusOK, response)
}

func (s *Server) serveIntakeMessage(
	w http.ResponseWriter,
	r *http.Request,
	span string,
	load func(ctx context.Context, ref string) (entity.MailMessage, bool, error),
) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), span)
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	message, found, err := load(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if !found {
		httpx.WriteError(w, http.StatusNotFound, "not_found", "no mail message with that ref")

		return
	}

	response := toMailMessageDetailResponse(message)

	if artifact, ok := s.mailAttachment(ctx, message); ok {
		response.Attachment = &artifact
	}

	httpx.WriteJSON(w, http.StatusOK, response)
}

// mailAttachment reads the document a captured mail carried, if it carried one. The row is
// metadata and the file is the document, so a reclaimed artifact simply offers nothing.
func (s *Server) mailAttachment(
	ctx context.Context,
	message entity.MailMessage,
) (mailAttachmentResponse, bool) {
	if message.CaptureRef == "" {
		return mailAttachmentResponse{}, false
	}

	artifact, found, err := s.deps.Artifacts.ArtifactByCaptureRef(ctx, message.CaptureRef)
	if err != nil || !found || artifact.DeletedAt != nil {
		return mailAttachmentResponse{}, false
	}

	return mailAttachmentResponse{
		Filename:    artifact.Filename,
		ContentType: artifact.ContentType,
		Bytes:       artifact.PlainBytes,
	}, true
}

func toIntakeResponse(config intake.Config) intakeConfigResponse {
	watchlist := make([]watchResponse, 0, len(config.Watchlist))

	for _, watch := range config.Watchlist {
		watchlist = append(watchlist, watchResponse{
			Kind: watch.Kind, Pattern: watch.Pattern, Enabled: watch.Active(),
		})
	}

	return intakeConfigResponse{Enabled: config.Enabled, Watchlist: watchlist}
}

func toWatches(in []watchRequest) []intake.Watch {
	out := make([]intake.Watch, 0, len(in))

	for _, watch := range in {
		out = append(out, intake.Watch{
			Kind: watch.Kind, Pattern: watch.Pattern, Enabled: watch.Enabled,
		})
	}

	return out
}

func watchOf(message entity.MailMessage) *mailWatchResponse {
	if message.WatchPattern == "" {
		return nil
	}

	return &mailWatchResponse{Kind: message.WatchKind, Pattern: message.WatchPattern}
}

func toMailMessageResponse(message entity.MailMessage) mailMessageResponse {
	response := mailMessageResponse{
		Ref:             message.Ref,
		Source:          message.Source,
		Handle:          message.MessageRef,
		ThreadRef:       message.ThreadRef,
		MessageIDHeader: message.MessageIDHeader,
		Subject:         message.Subject,
		FromAddress:     message.FromAddress,
		FromName:        message.FromName,
		Snippet:         message.Snippet,
		Watch:           watchOf(message),
		ReceivedAt:      message.ReceivedAt.Format(time.RFC3339),
		ObservedAt:      message.ObservedAt.Format(time.RFC3339),
		Status:          message.Status,
		CaptureRef:      message.CaptureRef,
		SkipReason:      message.SkipReason,
		SupersededBy:    message.SupersededBy,
	}

	if !message.LastSyncedAt.IsZero() {
		response.LastSyncedAt = message.LastSyncedAt.Format(time.RFC3339)
	}

	return response
}

func toMailMessageDetailResponse(message entity.MailMessage) mailMessageDetailResponse {
	response := mailMessageDetailResponse{
		Ref:              message.Ref,
		Source:           message.Source,
		Handle:           message.MessageRef,
		ThreadRef:        message.ThreadRef,
		MessageIDHeader:  message.MessageIDHeader,
		ProviderRevision: message.ProviderRevision,
		Subject:          message.Subject,
		FromAddress:      message.FromAddress,
		FromName:         message.FromName,
		Snippet:          message.Snippet,
		Body:             message.BodyText,
		Watch:            watchOf(message),
		ReceivedAt:       message.ReceivedAt.Format(time.RFC3339),
		ObservedAt:       message.ObservedAt.Format(time.RFC3339),
		Status:           message.Status,
		SkipReason:       message.SkipReason,
		Attempts:         message.Attempts,
		LastError:        message.LastError,
		CaptureRef:       message.CaptureRef,
		SupersededBy:     message.SupersededBy,
	}

	if !message.LastSyncedAt.IsZero() {
		response.LastSyncedAt = message.LastSyncedAt.Format(time.RFC3339)
	}

	if message.ContentPurgedAt != nil {
		response.ContentPurgedAt = message.ContentPurgedAt.Format(time.RFC3339)
	}

	return response
}
