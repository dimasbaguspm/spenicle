package assistant

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/llm"
)

const (
	toolListAccounts       = "list_accounts"
	toolGetImport          = "get_import"
	toolSuggestCategory    = "suggest_category"
	toolProposeImportFixes = "propose_import_fixes"
	maxProposalFixes       = 200
)

type listAccountsArgs struct {
	Kind string `json:"kind,omitempty"`
}

type getImportArgs struct {
	BatchRef string `json:"batch_ref"`
}

type suggestCategoryArgs struct {
	Text string `json:"text"`
}

type proposeImportFixesArgs struct {
	BatchRef string                      `json:"batch_ref"`
	Fixes    []entity.AssistantImportFix `json:"fixes"`
	Commit   bool                        `json:"commit,omitempty"`
}

type accountView struct {
	Ref  string `json:"ref"`
	Name string `json:"name"`
	Kind string `json:"kind"`
}

type importRowView struct {
	RowIndex      int    `json:"row_index"`
	OccurredOn    string `json:"occurred_on"`
	AmountMinor   string `json:"amount_minor"`
	Currency      string `json:"currency"`
	Description   string `json:"description"`
	CategoryRef   string `json:"category_ref,omitempty"`
	Status        string `json:"status"`
	ClashKind     string `json:"clash_kind,omitempty"`
	ClashEntryRef string `json:"clash_entry_ref,omitempty"`
}

type importView struct {
	Ref       string          `json:"ref"`
	Filename  string          `json:"filename"`
	Status    string          `json:"status"`
	Currency  string          `json:"currency"`
	RowsTotal int             `json:"rows_total"`
	Rows      []importRowView `json:"rows"`
}

type proposalAck struct {
	ProposalRef string `json:"proposal_ref"`
	Status      string `json:"status"`
	Summary     string `json:"summary"`
}

func toolDefinitions() []llm.Tool {
	return []llm.Tool{
		{
			Type: "function",
			Function: llm.FunctionDefinition{
				Name: toolListAccounts,
				Description: "List the chart of accounts (refs, names and kinds). " +
					"Optionally filter by kind: asset, liability, equity, expense or income.",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"kind": map[string]any{"type": "string"},
					},
				},
			},
		},
		{
			Type: "function",
			Function: llm.FunctionDefinition{
				Name: toolGetImport,
				Description: "Read one statement draft: its rows, amounts, descriptions, " +
					"current categories, statuses and clash warnings.",
				Parameters: map[string]any{
					"type":     "object",
					"required": []string{"batch_ref"},
					"properties": map[string]any{
						"batch_ref": map[string]any{"type": "string", "description": "32-hex statement ref"},
					},
				},
			},
		},
		{
			Type: "function",
			Function: llm.FunctionDefinition{
				Name: toolSuggestCategory,
				Description: "Ask Spenicle's deterministic categorization rules " +
					"which expense category matches a description.",
				Parameters: map[string]any{
					"type":     "object",
					"required": []string{"text"},
					"properties": map[string]any{
						"text": map[string]any{"type": "string"},
					},
				},
			},
		},
		proposeImportFixesDefinition(),
	}
}

func proposeImportFixesDefinition() llm.Tool {
	return llm.Tool{
		Type: "function",
		Function: llm.FunctionDefinition{
			Name: toolProposeImportFixes,
			Description: "Prepare a proposal to change statement rows (category and/or " +
				"accepted/skipped) and optionally commit the batch. The person must " +
				"confirm the proposal before anything changes.",
			Parameters: map[string]any{
				"type":     "object",
				"required": []string{"batch_ref", "fixes"},
				"properties": map[string]any{
					"batch_ref": map[string]any{"type": "string"},
					"commit":    map[string]any{"type": "boolean"},
					"fixes": map[string]any{
						"type": "array",
						"items": map[string]any{
							"type":     "object",
							"required": []string{"row_index"},
							"properties": map[string]any{
								"row_index":    map[string]any{"type": "integer"},
								"category_ref": map[string]any{"type": "string"},
								"status": map[string]any{
									"type": "string", "enum": []string{"accepted", "skipped"},
								},
							},
						},
					},
				},
			},
		},
	}
}

func (s *Service) executeTool(
	ctx context.Context,
	conversationRef string,
	call llm.ToolCall,
) (string, *entity.AssistantProposal) {
	output, proposal, err := s.dispatchTool(ctx, conversationRef, call)
	if err != nil {
		return `{"error":` + strconv.Quote(err.Error()) + `}`, proposal
	}

	return output, proposal
}

func (s *Service) dispatchTool(
	ctx context.Context,
	conversationRef string,
	call llm.ToolCall,
) (string, *entity.AssistantProposal, error) {
	switch call.Function.Name {
	case toolListAccounts:
		output, err := s.listAccountsTool(ctx, call.Function.Arguments)
		return output, nil, err
	case toolGetImport:
		output, err := s.getImportTool(ctx, call.Function.Arguments)
		return output, nil, err
	case toolSuggestCategory:
		output, err := s.suggestCategoryTool(ctx, call.Function.Arguments)
		return output, nil, err
	case toolProposeImportFixes:
		output, proposal, err := s.proposeImportFixesTool(ctx, conversationRef, call.Function.Arguments)
		return output, proposal, err
	default:
		return "", nil, fmt.Errorf("unknown tool %q", call.Function.Name)
	}
}

func (s *Service) listAccountsTool(ctx context.Context, rawArgs string) (string, error) {
	var args listAccountsArgs
	if err := decodeToolArgs(rawArgs, &args); err != nil {
		return "", err
	}

	accounts, err := s.accounts.ListAccounts(ctx, entity.AccountFilter{
		Kind:  strings.TrimSpace(args.Kind),
		Limit: maxProposalFixes,
	})
	if err != nil {
		return "", err
	}

	views := make([]accountView, 0, len(accounts))
	for _, account := range accounts {
		views = append(views, accountView{Ref: account.Ref, Name: account.Name, Kind: account.Kind})
	}

	return encodeJSON(views)
}

func (s *Service) getImportTool(ctx context.Context, rawArgs string) (string, error) {
	var args getImportArgs
	if err := decodeToolArgs(rawArgs, &args); err != nil {
		return "", err
	}

	batchRef := strings.TrimSpace(args.BatchRef)
	if batchRef == "" {
		return "", errors.New("batch_ref is required")
	}

	batch, err := s.imports.Get(ctx, batchRef)
	if err != nil {
		return "", err
	}

	view := importView{
		Ref: batch.Ref, Filename: batch.Filename, Status: batch.Status,
		Currency: batch.Currency, RowsTotal: batch.RowsTotal,
		Rows: make([]importRowView, 0, len(batch.Rows)),
	}

	for _, row := range batch.Rows {
		view.Rows = append(view.Rows, importRowView{
			RowIndex:      row.RowIndex,
			OccurredOn:    row.OccurredOn.UTC().Format(constant.DateLayout),
			AmountMinor:   strconv.FormatInt(row.AmountMinor, 10),
			Currency:      row.Currency,
			Description:   row.Description,
			CategoryRef:   row.CategoryRef,
			Status:        row.Status,
			ClashKind:     row.ClashKind,
			ClashEntryRef: row.ClashEntryRef,
		})
	}

	return encodeJSON(view)
}

func (s *Service) suggestCategoryTool(ctx context.Context, rawArgs string) (string, error) {
	var args suggestCategoryArgs
	if err := decodeToolArgs(rawArgs, &args); err != nil {
		return "", err
	}

	text := strings.TrimSpace(args.Text)
	if text == "" {
		return "", errors.New("text is required")
	}

	suggestion, err := s.suggester.Suggest(ctx, text)
	if err != nil {
		return "", err
	}

	return encodeJSON(map[string]string{
		"account_ref":  suggestion.AccountRef,
		"account_name": suggestion.AccountName,
	})
}

func (s *Service) proposeImportFixesTool(
	ctx context.Context,
	conversationRef string,
	rawArgs string,
) (string, *entity.AssistantProposal, error) {
	var args proposeImportFixesArgs
	if err := decodeToolArgs(rawArgs, &args); err != nil {
		return "", nil, err
	}

	batchRef := strings.TrimSpace(args.BatchRef)
	if batchRef == "" || len(args.Fixes) == 0 || len(args.Fixes) > maxProposalFixes {
		return "", nil, fmt.Errorf("batch_ref and 1-%d fixes are required", maxProposalFixes)
	}

	batch, err := s.imports.Get(ctx, batchRef)
	if err != nil {
		return "", nil, err
	}

	if batch.IsClosed() {
		return "", nil, fmt.Errorf(
			"%w: import batch %s is %s", entity.ErrImportClosed, batchRef, batch.Status,
		)
	}

	if fixErr := s.validateProposalFixes(ctx, batch, args.Fixes); fixErr != nil {
		return "", nil, fixErr
	}

	payload, err := json.Marshal(entity.AssistantImportFixes{
		BatchRef: batchRef,
		Fixes:    args.Fixes,
		Commit:   args.Commit,
	})
	if err != nil {
		return "", nil, fmt.Errorf("encode proposal: %w", err)
	}

	proposal := entity.AssistantProposal{
		Ref:             uuid.New(),
		ConversationRef: conversationRef,
		Kind:            entity.AssistantProposalKindImportFixes,
		Payload:         string(payload),
		Status:          entity.AssistantProposalPending,
	}

	output, err := encodeJSON(proposalAck{
		ProposalRef: proposal.Ref,
		Status:      proposal.Status,
		Summary: fmt.Sprintf("%d row fix(es) on statement %s%s",
			len(args.Fixes), batchRef, commitSuffix(args.Commit)),
	})
	if err != nil {
		return "", nil, err
	}

	return output, &proposal, nil
}

func (s *Service) validateProposalFixes(
	ctx context.Context,
	batch entity.ImportBatch,
	fixes []entity.AssistantImportFix,
) error {
	rows := make(map[int]bool, len(batch.Rows))
	for _, row := range batch.Rows {
		rows[row.RowIndex] = true
	}

	for _, fix := range fixes {
		if err := validateImportFix(fix, rows); err != nil {
			return err
		}

		if err := s.validateFixCategory(ctx, fix.CategoryRef); err != nil {
			return err
		}
	}

	return nil
}

func validateImportFix(fix entity.AssistantImportFix, rows map[int]bool) error {
	if fix.RowIndex < 0 || !rows[fix.RowIndex] {
		return fmt.Errorf("row_index %d is not on this statement", fix.RowIndex)
	}

	if fix.CategoryRef == "" && fix.Status == "" {
		return fmt.Errorf("row %d names no change", fix.RowIndex)
	}

	if fix.Status != "" && fix.Status != constant.ImportRowStatusAccepted &&
		fix.Status != constant.ImportRowStatusSkipped {
		return fmt.Errorf("row %d status %q must be accepted or skipped", fix.RowIndex, fix.Status)
	}

	return nil
}

func commitSuffix(commit bool) string {
	if commit {
		return " and commit it"
	}

	return ""
}

func decodeToolArgs(raw string, target any) error {
	if strings.TrimSpace(raw) == "" {
		raw = "{}"
	}

	if err := json.Unmarshal([]byte(raw), target); err != nil {
		return fmt.Errorf("invalid tool arguments: %w", err)
	}

	return nil
}

func encodeJSON(value any) (string, error) {
	encoded, err := json.Marshal(value)
	if err != nil {
		return "", fmt.Errorf("encode tool result: %w", err)
	}

	return string(encoded), nil
}
