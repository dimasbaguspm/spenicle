package assistant

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository"
	"github.com/dimasbaguspm/spenicle/internal/repository/llm"
)

const (
	defaultConversationTitle = "New chat"
	maxToolIterations        = 8
	maxListedConversations   = 50
	importRefMarker          = "\n\nStatement reference: "
	fallbackProposalReply    = "I prepared a proposal. Review it below."
	systemPrompt             = `You are the Spenicle assistant inside a self-hosted,
single-user expense tracker.
You help the person understand their accounts and prepare fixes to imported statements.

Rules:
- Use the tools to read real data; never invent refs, names, amounts or row numbers.
- Money is stored as integer minor units and currency codes; report it in human form.
- Any change to the ledger or imports must be proposed with propose_import_fixes;
  the person confirms it in the app.
- When a statement reference is present, call get_import first, explain the rows or clashes you see,
  and call propose_import_fixes with concrete row-index fixes.
- Keep answers short and reply in the language of the person's message.`
)

type Service struct {
	store     repository.Assistant
	accounts  repository.Accounts
	imports   ImportReader
	suggester Suggester
	provider  ChatProvider
	config    ConfigStore
	clock     TimeSource
}

func New(
	store repository.Assistant,
	accounts repository.Accounts,
	imports ImportReader,
	suggester Suggester,
	provider ChatProvider,
	config ConfigStore,
	clock TimeSource,
) *Service {
	return &Service{
		store: store, accounts: accounts, imports: imports, suggester: suggester,
		provider: provider, config: config, clock: clock,
	}
}

var _ Contract = (*Service)(nil)

func (s *Service) Status(ctx context.Context) (Status, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Assistant.Status")
	defer endSpan()

	settings, err := s.config.LoadAssistant(ctx)
	if err != nil {
		return Status{}, err
	}

	extraction, err := s.config.LoadExtraction(ctx)
	if err != nil {
		return Status{}, err
	}

	status := Status{Provider: settings.Provider}
	providers := make([]ProviderInfo, 0, len(entity.ExtractionProviderSpecs()))

	for _, spec := range entity.ExtractionProviderSpecs() {
		if spec.Kind != entity.ExtractionKindOpenAICompatible {
			continue
		}

		saved, found := extraction.Provider(spec.ID)

		info := ProviderInfo{
			ID:     spec.ID,
			Label:  spec.Label,
			Model:  saved.Model,
			Saved:  found && saved.APIKey != "" && saved.Model != "",
			Active: settings.Provider == spec.ID && found && saved.APIKey != "",
		}
		if info.Saved && info.Active {
			status.Enabled = true
		}

		providers = append(providers, info)
	}

	status.Providers = providers

	return status, nil
}

func (s *Service) Configure(ctx context.Context, provider string) (Status, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Assistant.Configure")
	defer endSpan()

	if _, err := s.config.SaveAssistant(ctx, strings.TrimSpace(provider)); err != nil {
		return Status{}, err
	}

	return s.Status(ctx)
}

func (s *Service) ListConversations(
	ctx context.Context,
	limit int,
) ([]entity.AssistantConversation, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Assistant.ListConversations")
	defer endSpan()

	if limit <= 0 || limit > maxListedConversations {
		limit = maxListedConversations
	}

	return s.store.ListAssistantConversations(ctx, limit)
}

func (s *Service) CreateConversation(
	ctx context.Context,
	title string,
) (entity.AssistantConversation, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Assistant.CreateConversation")
	defer endSpan()

	title = strings.TrimSpace(title)
	if title == "" {
		title = defaultConversationTitle
	}

	if len([]rune(title)) > entity.AssistantMaxTitleLength {
		return entity.AssistantConversation{}, fmt.Errorf("%w: title is too long", entity.ErrAssistantInvalid)
	}

	now := s.clock.Now().UTC()

	return s.store.CreateAssistantConversation(ctx, entity.AssistantConversation{
		Title:     title,
		CreatedAt: now,
		UpdatedAt: now,
	})
}

func (s *Service) GetConversation(
	ctx context.Context,
	ref string,
) (entity.AssistantConversation, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Assistant.GetConversation")
	defer endSpan()

	conversation, found, err := s.store.AssistantConversationByRef(ctx, ref)
	if err != nil {
		return entity.AssistantConversation{}, err
	}

	if !found {
		return entity.AssistantConversation{}, fmt.Errorf(
			"%w: assistant conversation %s", entity.ErrNotFound, ref,
		)
	}

	return s.hydrate(ctx, conversation)
}

func (s *Service) SendMessage(
	ctx context.Context,
	input SendMessageInput,
) (entity.AssistantConversation, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Assistant.SendMessage")
	defer endSpan()

	text := strings.TrimSpace(input.Text)
	if text == "" || len([]rune(text)) > entity.AssistantMaxMessageLength {
		return entity.AssistantConversation{}, fmt.Errorf(
			"%w: message text is 1 to %d characters",
			entity.ErrAssistantInvalid, entity.AssistantMaxMessageLength,
		)
	}

	conversation, found, err := s.store.AssistantConversationByRef(ctx, input.ConversationRef)
	if err != nil {
		return entity.AssistantConversation{}, err
	}

	if !found {
		return entity.AssistantConversation{}, fmt.Errorf(
			"%w: assistant conversation %s", entity.ErrNotFound, input.ConversationRef,
		)
	}

	client, err := s.provider.Assistant(ctx)
	if err != nil {
		return entity.AssistantConversation{}, err
	}

	content := text
	if trimmedRef := strings.TrimSpace(input.ImportRef); trimmedRef != "" {
		content += importRefMarker + trimmedRef
	}

	history, err := s.store.ListAssistantMessages(ctx, conversation.Ref)
	if err != nil {
		return entity.AssistantConversation{}, err
	}

	messages := buildMessages(history, content)

	reply, proposals, err := s.runToolLoop(ctx, client, conversation.Ref, messages)
	if err != nil {
		return entity.AssistantConversation{}, err
	}

	if reply == "" && len(proposals) > 0 {
		reply = fallbackProposalReply
	}

	if reply == "" {
		return entity.AssistantConversation{}, fmt.Errorf(
			"%w: assistant returned an empty reply", entity.ErrAssistantInvalid,
		)
	}

	return s.saveExchange(ctx, conversation, content, reply, proposals)
}

func (s *Service) ApplyProposal(
	ctx context.Context,
	ref string,
) (entity.AssistantProposal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Assistant.ApplyProposal")
	defer endSpan()

	proposal, err := s.pendingProposal(ctx, ref)
	if err != nil {
		return entity.AssistantProposal{}, err
	}

	var resultRef string

	switch proposal.Kind {
	case entity.AssistantProposalKindImportFixes:
		batchRef, applyErr := s.applyImportFixes(ctx, proposal.Payload)
		if applyErr != nil {
			return entity.AssistantProposal{}, applyErr
		}

		resultRef = batchRef
	default:
		return entity.AssistantProposal{}, fmt.Errorf("%w: proposal kind %q",
			entity.ErrAssistantInvalid, proposal.Kind)
	}

	return s.store.SetAssistantProposalStatus(
		ctx, ref, entity.AssistantProposalApplied, resultRef, s.clock.Now().UTC(),
	)
}

func (s *Service) RejectProposal(
	ctx context.Context,
	ref string,
) (entity.AssistantProposal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Assistant.RejectProposal")
	defer endSpan()

	if _, err := s.pendingProposal(ctx, ref); err != nil {
		return entity.AssistantProposal{}, err
	}

	return s.store.SetAssistantProposalStatus(
		ctx, ref, entity.AssistantProposalRejected, "", s.clock.Now().UTC(),
	)
}

func (s *Service) hydrate(
	ctx context.Context,
	conversation entity.AssistantConversation,
) (entity.AssistantConversation, error) {
	messages, err := s.store.ListAssistantMessages(ctx, conversation.Ref)
	if err != nil {
		return entity.AssistantConversation{}, err
	}

	proposals, err := s.store.ListAssistantProposals(ctx, conversation.Ref)
	if err != nil {
		return entity.AssistantConversation{}, err
	}

	conversation.Messages = messages
	conversation.Proposals = proposals

	return conversation, nil
}

func buildMessages(history []entity.AssistantMessage, content string) []llm.Message {
	messages := make([]llm.Message, 0, len(history)+2)
	messages = append(messages, llm.Message{Role: "system", Content: systemPrompt})

	for _, message := range history {
		messages = append(messages, llm.Message{Role: message.Role, Content: message.Content})
	}

	return append(messages, llm.Message{Role: "user", Content: content})
}

func (s *Service) runToolLoop(
	ctx context.Context,
	client *llm.Client,
	conversationRef string,
	messages []llm.Message,
) (string, []entity.AssistantProposal, error) {
	var proposals []entity.AssistantProposal

	for range maxToolIterations {
		response, err := client.Chat(ctx, llm.Request{
			Messages:  messages,
			Tools:     toolDefinitions(),
			SessionID: conversationRef,
		})
		if err != nil {
			return "", nil, err
		}

		if len(response.ToolCalls) == 0 {
			return strings.TrimSpace(response.Content), proposals, nil
		}

		messages = append(messages, llm.Message{
			Role: "assistant", Content: response.Content, ToolCalls: response.ToolCalls,
		})

		for _, call := range response.ToolCalls {
			output, proposal := s.executeTool(ctx, conversationRef, call)
			if proposal != nil {
				proposals = append(proposals, *proposal)
			}

			messages = append(messages, llm.Message{
				Role: "tool", ToolCallID: call.ID, Content: output,
			})
		}
	}

	return "", nil, fmt.Errorf("%w: assistant did not finish after %d steps",
		entity.ErrAssistantInvalid, maxToolIterations)
}

func (s *Service) saveExchange(
	ctx context.Context,
	conversation entity.AssistantConversation,
	userContent, reply string,
	proposals []entity.AssistantProposal,
) (entity.AssistantConversation, error) {
	now := s.clock.Now().UTC()

	title := conversation.Title
	if title == "" || title == defaultConversationTitle {
		title = summarizeTitle(userContent)
	}

	updated, err := s.store.UpdateAssistantConversation(ctx, conversation.Ref, title, now)
	if err != nil {
		return entity.AssistantConversation{}, err
	}

	if _, err := s.store.AppendAssistantMessage(ctx, entity.AssistantMessage{
		ConversationRef: conversation.Ref,
		Role:            entity.AssistantRoleUser,
		Content:         userContent,
		CreatedAt:       now,
	}); err != nil {
		return entity.AssistantConversation{}, err
	}

	if _, err := s.store.AppendAssistantMessage(ctx, entity.AssistantMessage{
		ConversationRef: conversation.Ref,
		Role:            entity.AssistantRoleAssistant,
		Content:         reply,
		CreatedAt:       now,
	}); err != nil {
		return entity.AssistantConversation{}, err
	}

	for _, proposal := range proposals {
		proposal.ConversationRef = conversation.Ref
		proposal.Status = entity.AssistantProposalPending
		proposal.CreatedAt = now

		if _, err := s.store.CreateAssistantProposal(ctx, proposal); err != nil {
			return entity.AssistantConversation{}, err
		}
	}

	return s.hydrate(ctx, updated)
}

func summarizeTitle(content string) string {
	line := strings.TrimSpace(strings.SplitN(content, "\n", 2)[0])

	runes := []rune(line)
	if len(runes) > entity.AssistantMaxTitleLength {
		runes = runes[:entity.AssistantMaxTitleLength]
	}

	title := strings.TrimSpace(string(runes))
	if title == "" {
		return defaultConversationTitle
	}

	return title
}

func (s *Service) pendingProposal(
	ctx context.Context,
	ref string,
) (entity.AssistantProposal, error) {
	proposal, found, err := s.store.AssistantProposalByRef(ctx, ref)
	if err != nil {
		return entity.AssistantProposal{}, err
	}

	if !found {
		return entity.AssistantProposal{}, fmt.Errorf(
			"%w: assistant proposal %s", entity.ErrNotFound, ref,
		)
	}

	if proposal.Status != entity.AssistantProposalPending {
		return entity.AssistantProposal{}, entity.ErrAssistantProposalClosed
	}

	return proposal, nil
}

func (s *Service) applyImportFixes(ctx context.Context, payload string) (string, error) {
	var fixes entity.AssistantImportFixes
	if err := json.Unmarshal([]byte(payload), &fixes); err != nil {
		return "", fmt.Errorf("%w: proposal payload: %w", entity.ErrAssistantInvalid, err)
	}

	for _, fix := range fixes.Fixes {
		if err := s.validateFixCategory(ctx, fix.CategoryRef); err != nil {
			return "", err
		}

		if _, err := s.imports.PatchRow(ctx, fixes.BatchRef, int64(fix.RowIndex),
			fix.CategoryRef, fix.Status); err != nil {
			return "", err
		}
	}

	if fixes.Commit {
		if _, err := s.imports.Commit(ctx, fixes.BatchRef); err != nil {
			return "", err
		}
	}

	return fixes.BatchRef, nil
}

func (s *Service) validateFixCategory(ctx context.Context, categoryRef string) error {
	if categoryRef == "" {
		return nil
	}

	account, found, err := s.accounts.AccountByRef(ctx, categoryRef)
	if err != nil {
		return err
	}

	if !found || account.Kind != constant.AccountKindExpense || account.ArchivedAt != nil {
		return fmt.Errorf("%w: category %s is not an active expense category",
			entity.ErrAssistantInvalid, categoryRef)
	}

	return nil
}
