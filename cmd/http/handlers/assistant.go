package handlers

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/assistant"
)

const assistantConversationLimit = 50

type assistantProviderInfo struct {
	ID     string `json:"id"`
	Label  string `json:"label"`
	Model  string `json:"model,omitempty"`
	Saved  bool   `json:"saved"`
	Active bool   `json:"active"`
}

type assistantStatusResponse struct {
	Provider  string                  `json:"provider,omitempty"`
	Enabled   bool                    `json:"enabled"`
	Providers []assistantProviderInfo `json:"providers"`
}

type assistantConfigureRequest struct {
	Provider string `json:"provider" validate:"max=64"`
}

type assistantConversationSummary struct {
	Ref       string `json:"ref"         pattern:"^[0-9a-f]{32}$"`
	Title     string `json:"title"`
	CreatedAt string `format:"date-time" json:"created_at"`
	UpdatedAt string `format:"date-time" json:"updated_at"`
}

type assistantConversationListResponse struct {
	Conversations []assistantConversationSummary `json:"conversations"`
}

type assistantConversationCreateRequest struct {
	Title string `json:"title,omitempty" validate:"max=80"`
}

type assistantMessageResponse struct {
	Ref       string `json:"ref"         pattern:"^[0-9a-f]{32}$"`
	Role      string `json:"role"`
	Content   string `json:"content"`
	CreatedAt string `format:"date-time" json:"created_at"`
}

type assistantProposalResponse struct {
	Ref       string          `json:"ref"                  pattern:"^[0-9a-f]{32}$"`
	Kind      string          `json:"kind"`
	Payload   json.RawMessage `json:"payload"              swaggertype:"object"`
	Status    string          `json:"status"`
	ResultRef string          `json:"result_ref,omitempty" pattern:"^[0-9a-f]{32}$"`
	CreatedAt string          `format:"date-time"          json:"created_at"`
	DecidedAt string          `format:"date-time"          json:"decided_at,omitempty"`
}

type assistantConversationResponse struct {
	assistantConversationSummary

	Messages  []assistantMessageResponse  `json:"messages"`
	Proposals []assistantProposalResponse `json:"proposals"`
}

type assistantSendRequest struct {
	Text      string `json:"text"                 maxLength:"8000"         validate:"required,max=8000"`
	ImportRef string `json:"import_ref,omitempty" pattern:"^[0-9a-f]{32}$" validate:"omitempty,ref"`
}

// @Summary     The assistant provider status and choices
// @Description Root credential only. Lists the saved OpenAI-compatible providers that can power the built-in chat, the selected one, and whether the assistant is enabled. Keys are never echoed.
// @Tags        assistant
// @Produce     json
// @Success     200 {object} assistantStatusResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/assistant [get]
func (s *Server) GetAssistantStatus(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Assistant.Status")
	defer endSpan()

	status, err := s.deps.Assistant.Status(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toAssistantStatusResponse(status))
}

// @Summary     Choose the assistant provider or turn the assistant off
// @Description Root credential only. Selects one saved OpenAI-compatible provider from the receipt-reading provider table to power the chat, or clears the selection to turn the assistant off without dropping any key.
// @Tags        assistant
// @Accept      json
// @Param       body body assistantConfigureRequest true "the provider id, or empty to disable"
// @Produce     json
// @Success     200 {object} assistantStatusResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/assistant [patch]
func (s *Server) ConfigureAssistant(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Assistant.Configure")
	defer endSpan()

	var request assistantConfigureRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	status, err := s.deps.Assistant.Configure(ctx, request.Provider)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toAssistantStatusResponse(status))
}

// @Summary     Every assistant conversation, newest first
// @Description Root credential only.
// @Tags        assistant
// @Produce     json
// @Success     200 {object} assistantConversationListResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/assistant/conversations [get]
func (s *Server) ListAssistantConversations(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Assistant.ListConversations")
	defer endSpan()

	conversations, err := s.deps.Assistant.ListConversations(ctx, assistantConversationLimit)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out := make([]assistantConversationSummary, 0, len(conversations))
	for _, conversation := range conversations {
		out = append(out, toAssistantConversationSummary(conversation))
	}

	httpx.WriteJSON(w, http.StatusOK, assistantConversationListResponse{Conversations: out})
}

// @Summary     Start an assistant conversation
// @Description Root credential only. An empty title starts as "New chat" and is replaced by the first message.
// @Tags        assistant
// @Accept      json
// @Param       body body assistantConversationCreateRequest false "optional title"
// @Produce     json
// @Success     201 {object} assistantConversationResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/assistant/conversations [post]
func (s *Server) CreateAssistantConversation(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Assistant.CreateConversation")
	defer endSpan()

	var request assistantConversationCreateRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	conversation, err := s.deps.Assistant.CreateConversation(ctx, request.Title)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusCreated, toAssistantConversationResponse(conversation))
}

// @Summary     One assistant conversation with its messages and proposals
// @Description Root credential only.
// @Tags        assistant
// @Param       ref path string true "conversation ref"
// @Produce     json
// @Success     200 {object} assistantConversationResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/assistant/conversations/{ref} [get]
func (s *Server) GetAssistantConversation(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Assistant.GetConversation")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	conversation, err := s.deps.Assistant.GetConversation(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toAssistantConversationResponse(conversation))
}

// @Summary     Send a chat message and run the assistant turn
// @Description Root credential only. Sends the text (optionally attached to a statement ref) through the configured provider's tool loop. Write tools only create pending proposals; nothing reaches the ledger until a proposal is applied.
// @Tags        assistant
// @Accept      json
// @Param       ref  path string                true "conversation ref"
// @Param       body body assistantSendRequest  true "message text and optional statement ref"
// @Produce     json
// @Success     200 {object} assistantConversationResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/assistant/conversations/{ref}/messages [post]
func (s *Server) SendAssistantMessage(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Assistant.SendMessage")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	var request assistantSendRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	conversation, err := s.deps.Assistant.SendMessage(ctx, assistant.SendMessageInput{
		ConversationRef: path.Ref,
		Text:            request.Text,
		ImportRef:       request.ImportRef,
	})
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toAssistantConversationResponse(conversation))
}

// @Summary     Apply a pending assistant proposal
// @Description Root credential only. Runs the proposal through the ordinary module paths (import row edits and optional commit) with their validation, events and audit trail. A proposal can be applied once.
// @Tags        assistant
// @Param       ref path string true "proposal ref"
// @Produce     json
// @Success     200 {object} assistantProposalResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/assistant/proposals/{ref}/apply [post]
func (s *Server) ApplyAssistantProposal(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Assistant.ApplyProposal")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	proposal, err := s.deps.Assistant.ApplyProposal(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toAssistantProposalResponse(proposal))
}

// @Summary     Reject a pending assistant proposal
// @Description Root credential only. Closes the proposal as rejected and changes nothing.
// @Tags        assistant
// @Param       ref path string true "proposal ref"
// @Produce     json
// @Success     200 {object} assistantProposalResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/assistant/proposals/{ref}/reject [post]
func (s *Server) RejectAssistantProposal(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Assistant.RejectProposal")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	proposal, err := s.deps.Assistant.RejectProposal(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toAssistantProposalResponse(proposal))
}

func toAssistantStatusResponse(status assistant.Status) assistantStatusResponse {
	providers := make([]assistantProviderInfo, 0, len(status.Providers))
	for _, provider := range status.Providers {
		providers = append(providers, assistantProviderInfo{
			ID: provider.ID, Label: provider.Label, Model: provider.Model,
			Saved: provider.Saved, Active: provider.Active,
		})
	}

	return assistantStatusResponse{
		Provider: status.Provider, Enabled: status.Enabled, Providers: providers,
	}
}

func toAssistantConversationSummary(
	conversation entity.AssistantConversation,
) assistantConversationSummary {
	return assistantConversationSummary{
		Ref:       conversation.Ref,
		Title:     conversation.Title,
		CreatedAt: conversation.CreatedAt.UTC().Format(constant.TimestampLayout),
		UpdatedAt: conversation.UpdatedAt.UTC().Format(constant.TimestampLayout),
	}
}

func toAssistantConversationResponse(
	conversation entity.AssistantConversation,
) assistantConversationResponse {
	messages := make([]assistantMessageResponse, 0, len(conversation.Messages))
	for _, message := range conversation.Messages {
		messages = append(messages, assistantMessageResponse{
			Ref:       message.Ref,
			Role:      message.Role,
			Content:   message.Content,
			CreatedAt: message.CreatedAt.UTC().Format(constant.TimestampLayout),
		})
	}

	proposals := make([]assistantProposalResponse, 0, len(conversation.Proposals))
	for _, proposal := range conversation.Proposals {
		proposals = append(proposals, toAssistantProposalResponse(proposal))
	}

	return assistantConversationResponse{
		assistantConversationSummary: toAssistantConversationSummary(conversation),
		Messages:                     messages,
		Proposals:                    proposals,
	}
}

func toAssistantProposalResponse(proposal entity.AssistantProposal) assistantProposalResponse {
	out := assistantProposalResponse{
		Ref:       proposal.Ref,
		Kind:      proposal.Kind,
		Payload:   json.RawMessage(proposal.Payload),
		Status:    proposal.Status,
		ResultRef: proposal.ResultRef,
		CreatedAt: proposal.CreatedAt.UTC().Format(constant.TimestampLayout),
	}

	if proposal.DecidedAt != nil {
		out.DecidedAt = proposal.DecidedAt.UTC().Format(constant.TimestampLayout)
	}

	return out
}

func (s *Server) assistantConfigured(ctx context.Context) (bool, error) {
	if s.deps.Assistant == nil {
		return false, nil
	}

	status, err := s.deps.Assistant.Status(ctx)
	if err != nil {
		return false, err
	}

	return status.Enabled, nil
}
