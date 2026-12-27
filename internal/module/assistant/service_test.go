package assistant_test

import (
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"go.uber.org/mock/gomock"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	assistantmocks "github.com/dimasbaguspm/spenicle/internal/mocks/assistant"
	"github.com/dimasbaguspm/spenicle/internal/module/assistant"
	"github.com/dimasbaguspm/spenicle/internal/repository/llm"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

const (
	testBatchRef    = "0123456789abcdef0123456789abcdef"
	testProviderKey = "test-key"
)

func testStore(t *testing.T) *sqlite.Store {
	t.Helper()

	ctx := t.Context()
	db, err := sqlite.Open(ctx, sqlite.Config{
		Path: filepath.Join(t.TempDir(), "assistant.db"),
	})
	if err != nil {
		t.Fatalf("open: %v", err)
	}
	t.Cleanup(func() { _ = db.Close() })

	if migrateErr := sqlite.Migrate(ctx, db); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	return sqlite.NewStore(db)
}

func chatServer(t *testing.T, responses []string) *httptest.Server {
	t.Helper()

	index := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		if index >= len(responses) {
			_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"done"}}]}`))

			return
		}

		_, _ = w.Write([]byte(responses[index]))
		index++
	}))
	t.Cleanup(server.Close)

	return server
}

func toolResponse(callID, name, arguments string) string {
	return fmt.Sprintf(
		`{"choices":[{"message":{"content":"","tool_calls":[{"id":%s,"type":"function",`+
			`"function":{"name":%s,"arguments":%s}}]}}]}`,
		strconv.Quote(callID), strconv.Quote(name), strconv.Quote(arguments),
	)
}

func newMotionFixture(t *testing.T) (*assistant.Service, entity.Account) {
	t.Helper()

	ctx := t.Context()
	store := testStore(t)
	category, err := store.CreateAccountWithParent(ctx, "Coffee", "expense", "IDR", "", "")
	if err != nil {
		t.Fatalf("create category: %v", err)
	}

	batch := entity.ImportBatch{
		Ref: testBatchRef, Filename: "statement.csv", Status: "draft",
		Currency: "IDR", RowsTotal: 1,
		Rows: []entity.ImportRow{{
			Ref: "ref-row", BatchRef: testBatchRef, RowIndex: 0, Description: "Kopi",
			AmountMinor: -25000, Currency: "IDR", Status: "pending",
		}},
	}

	server := chatServer(t, []string{
		toolResponse("call_1", "propose_import_fixes",
			`{"batch_ref":"`+testBatchRef+`","fixes":[{"row_index":0,"category_ref":"`+
				category.Ref+`","status":"accepted"}]}`),
		`{"choices":[{"message":{"content":"I prepared one proposal."}}]}`,
	})
	client, err := llm.New("openai", server.URL, testProviderKey, "model", 5*time.Second)
	if err != nil {
		t.Fatalf("llm client: %v", err)
	}

	ctrl := gomock.NewController(t)
	config := assistantmocks.NewMockConfigStore(ctrl)
	imports := assistantmocks.NewMockImportReader(ctrl)
	provider := assistantmocks.NewMockChatProvider(ctrl)
	suggester := assistantmocks.NewMockSuggester(ctrl)

	config.EXPECT().LoadAssistant(gomock.Any()).Return(
		entity.AssistantSettings{Provider: "openai"}, nil,
	).AnyTimes()
	config.EXPECT().LoadExtraction(gomock.Any()).Return(entity.Extraction{
		Active: "openai",
		Providers: map[string]entity.ExtractionProvider{
			"openai": {APIKey: testProviderKey, Model: "model"},
		},
	}, nil).AnyTimes()
	provider.EXPECT().Assistant(gomock.Any()).Return(client, nil)
	imports.EXPECT().Get(gomock.Any(), testBatchRef).Return(batch, nil)
	imports.EXPECT().PatchRow(gomock.Any(), testBatchRef, int64(0), category.Ref, "accepted").
		Return(batch, nil)

	return assistant.New(
		store, store, imports, suggester, provider, config, clock.System{},
	), category
}

func TestSendMessageRunsTheToolLoopAndAppliesAProposal(t *testing.T) {
	t.Parallel()

	ctx := t.Context()
	service, _ := newMotionFixture(t)

	created, err := service.CreateConversation(ctx, "")
	if err != nil {
		t.Fatalf("create conversation: %v", err)
	}

	conversation, err := service.SendMessage(ctx, assistant.SendMessageInput{
		ConversationRef: created.Ref, Text: "Fix my statement", ImportRef: testBatchRef,
	})
	if err != nil {
		t.Fatalf("send message: %v", err)
	}

	if len(conversation.Messages) != 2 {
		t.Fatalf("messages = %d, want 2", len(conversation.Messages))
	}

	if conversation.Title != "Fix my statement" {
		t.Fatalf("title = %q", conversation.Title)
	}

	if len(conversation.Proposals) != 1 || conversation.Proposals[0].Status != "pending" {
		t.Fatalf("proposals = %+v", conversation.Proposals)
	}

	proposal := conversation.Proposals[0]
	applied, err := service.ApplyProposal(ctx, proposal.Ref)
	if err != nil {
		t.Fatalf("apply: %v", err)
	}

	if applied.Status != entity.AssistantProposalApplied || applied.ResultRef != testBatchRef {
		t.Fatalf("applied = %+v", applied)
	}

	if _, twiceErr := service.ApplyProposal(ctx, proposal.Ref); !errors.Is(
		twiceErr, entity.ErrAssistantProposalClosed,
	) {
		t.Fatalf("second apply error = %v", twiceErr)
	}
}

func TestConfigureRejectsAnUnknownProvider(t *testing.T) {
	t.Parallel()

	ctrl := gomock.NewController(t)
	config := assistantmocks.NewMockConfigStore(ctrl)
	config.EXPECT().SaveAssistant(gomock.Any(), "missing").Return(
		entity.AssistantSettings{}, entity.ErrAssistantProvider,
	)

	service := assistant.New(
		testStore(t), testStore(t),
		assistantmocks.NewMockImportReader(ctrl), assistantmocks.NewMockSuggester(ctrl),
		assistantmocks.NewMockChatProvider(ctrl), config, clock.System{},
	)

	_, err := service.Configure(t.Context(), "missing")
	if !errors.Is(err, entity.ErrAssistantProvider) {
		t.Fatalf("error = %v, want ErrAssistantProvider", err)
	}
}

func TestSendMessageRefusesAnEmptyMessage(t *testing.T) {
	t.Parallel()

	ctrl := gomock.NewController(t)
	service := assistant.New(
		testStore(t), testStore(t),
		assistantmocks.NewMockImportReader(ctrl), assistantmocks.NewMockSuggester(ctrl),
		assistantmocks.NewMockChatProvider(ctrl), assistantmocks.NewMockConfigStore(ctrl), clock.System{},
	)

	_, err := service.SendMessage(t.Context(), assistant.SendMessageInput{
		ConversationRef: testBatchRef, Text: "   ",
	})
	if !errors.Is(err, entity.ErrAssistantInvalid) {
		t.Fatalf("error = %v, want ErrAssistantInvalid", err)
	}

	if !strings.Contains(err.Error(), "1 to") {
		t.Fatalf("error = %v, want length hint", err)
	}
}
