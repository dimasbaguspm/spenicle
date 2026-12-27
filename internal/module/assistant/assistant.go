// Package assistant owns the built-in chat: conversations, the provider choice,
// the tool loop and the proposals a person confirms before anything is applied.
package assistant

//go:generate go run go.uber.org/mock/mockgen -source=assistant.go -destination=../../mocks/assistant/assistant.go -package mocks

import (
	"context"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/llm"
)

type ProviderInfo struct {
	ID     string
	Label  string
	Model  string
	Saved  bool
	Active bool
}

type Status struct {
	Provider  string
	Enabled   bool
	Providers []ProviderInfo
}

type SendMessageInput struct {
	ConversationRef string
	Text            string
	ImportRef       string
}

type Suggestion struct {
	AccountRef  string
	AccountName string
}

type ImportReader interface {
	Get(ctx context.Context, ref string) (entity.ImportBatch, error)
	PatchRow(ctx context.Context, ref string, index int64, categoryRef, status string) (
		entity.ImportBatch, error,
	)
	Commit(ctx context.Context, ref string) (entity.ImportBatch, error)
}

type Suggester interface {
	Suggest(ctx context.Context, text string) (Suggestion, error)
}

type ChatProvider interface {
	Assistant(ctx context.Context) (*llm.Client, error)
}

type ConfigStore interface {
	LoadAssistant(ctx context.Context) (entity.AssistantSettings, error)
	SaveAssistant(ctx context.Context, provider string) (entity.AssistantSettings, error)
	LoadExtraction(ctx context.Context) (entity.Extraction, error)
}

type Contract interface {
	Status(ctx context.Context) (Status, error)
	Configure(ctx context.Context, provider string) (Status, error)
	ListConversations(ctx context.Context, limit int) ([]entity.AssistantConversation, error)
	CreateConversation(ctx context.Context, title string) (entity.AssistantConversation, error)
	GetConversation(ctx context.Context, ref string) (entity.AssistantConversation, error)
	SendMessage(ctx context.Context, input SendMessageInput) (entity.AssistantConversation, error)
	ApplyProposal(ctx context.Context, ref string) (entity.AssistantProposal, error)
	RejectProposal(ctx context.Context, ref string) (entity.AssistantProposal, error)
}

type TimeSource interface{ Now() time.Time }
