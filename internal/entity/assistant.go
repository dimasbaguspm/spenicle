package entity

import (
	"errors"
	"strings"
	"time"
)

const (
	AssistantRoleUser      = "user"
	AssistantRoleAssistant = "assistant"

	AssistantProposalPending  = "pending"
	AssistantProposalApplied  = "applied"
	AssistantProposalRejected = "rejected"

	AssistantProposalKindImportFixes = "import_fixes"

	AssistantMaxTitleLength   = 80
	AssistantMaxMessageLength = 8000
)

var (
	ErrAssistantNotConfigured  = errors.New("assistant is not configured")
	ErrAssistantProvider       = errors.New("assistant needs a saved OpenAI-compatible provider")
	ErrAssistantInvalid        = errors.New("invalid assistant request")
	ErrAssistantProposalClosed = errors.New("assistant proposal is already decided")
)

type AssistantSettings struct {
	Provider string `json:"provider,omitempty"`
}

func (s AssistantSettings) Normalize() AssistantSettings {
	return AssistantSettings{Provider: strings.TrimSpace(s.Provider)}
}

type AssistantConversation struct {
	ID        int64
	Ref       string
	Title     string
	CreatedAt time.Time
	UpdatedAt time.Time
	Messages  []AssistantMessage
	Proposals []AssistantProposal
}

type AssistantMessage struct {
	ID              int64
	Ref             string
	ConversationRef string
	Role            string
	Content         string
	CreatedAt       time.Time
}

type AssistantProposal struct {
	ID              int64
	Ref             string
	ConversationRef string
	Kind            string
	Payload         string
	Status          string
	ResultRef       string
	CreatedAt       time.Time
	DecidedAt       *time.Time
}

type AssistantImportFix struct {
	RowIndex    int    `json:"row_index"`
	CategoryRef string `json:"category_ref,omitempty"`
	Status      string `json:"status,omitempty"`
}

type AssistantImportFixes struct {
	BatchRef string               `json:"batch_ref"`
	Fixes    []AssistantImportFix `json:"fixes"`
	Commit   bool                 `json:"commit,omitempty"`
}
