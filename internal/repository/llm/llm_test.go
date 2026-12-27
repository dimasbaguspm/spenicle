package llm_test

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/repository/llm"
)

func TestChatSendsMessagesAndReturnsContent(t *testing.T) {
	t.Parallel()

	var gotBody map[string]any

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &gotBody)

		_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"hello back"}}]}`))
	}))
	t.Cleanup(server.Close)

	client, err := llm.New("test", server.URL, "key", "model", 5*time.Second)
	if err != nil {
		t.Fatalf("new: %v", err)
	}

	response, err := client.Chat(context.Background(), llm.Request{
		Messages: []llm.Message{
			{Role: "system", Content: "be helpful"},
			{Role: "user", Content: "hi"},
		},
		ResponseFormat: &llm.ResponseFormat{Type: "json_object"},
	})
	if err != nil {
		t.Fatalf("chat: %v", err)
	}

	if response.Content != "hello back" {
		t.Fatalf("content = %q", response.Content)
	}

	if gotBody["model"] != "model" {
		t.Fatalf("model = %v", gotBody["model"])
	}

	if format, _ := gotBody["response_format"].(map[string]any); format["type"] != "json_object" {
		t.Fatalf("response_format = %v", gotBody["response_format"])
	}

	messages, _ := gotBody["messages"].([]any)
	if len(messages) != 2 {
		t.Fatalf("messages = %v", gotBody["messages"])
	}
}

func TestChatErrorsOnVendorFailure(t *testing.T) {
	t.Parallel()

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"error":{"message":"bad key"}}`))
	}))
	t.Cleanup(server.Close)

	client, err := llm.New("test", server.URL, "key", "model", 5*time.Second)
	if err != nil {
		t.Fatalf("new: %v", err)
	}

	_, err = client.Chat(context.Background(), llm.Request{
		Messages: []llm.Message{{Role: "user", Content: "hi"}},
	})
	if err == nil || !strings.Contains(err.Error(), "bad key") {
		t.Fatalf("error = %v, want bad key", err)
	}
}

func TestOnlyOpenCodeGoRequestsCarryTheSessionHeader(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name       string
		label      string
		session    string
		wantExact  string
		wantNonPty bool
	}{
		{
			name:  "opencode go uses the conversation session id",
			label: "opencode_go", session: "conversation-ref",
			wantExact: "conversation-ref",
		},
		{name: "opencode go falls back to a stable client session", label: "opencode_go", wantNonPty: true},
		{name: "openai does not receive the opencode header", label: "openai"},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			t.Parallel()

			var (
				gotSession string
				gotAgent   string
			)

			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				gotSession = r.Header.Get("X-Opencode-Session")
				gotAgent = r.Header.Get("User-Agent")
				_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"ok"}}]}`))
			}))
			t.Cleanup(server.Close)

			client, err := llm.New(testCase.label, server.URL, "key", "model", 5*time.Second)
			if err != nil {
				t.Fatalf("new: %v", err)
			}

			if _, chatErr := client.Chat(context.Background(), llm.Request{
				Messages:  []llm.Message{{Role: "user", Content: "hi"}},
				SessionID: testCase.session,
			}); chatErr != nil {
				t.Fatalf("chat: %v", chatErr)
			}

			if gotAgent != "spenicle/2.0" {
				t.Fatalf("user agent = %q", gotAgent)
			}

			if testCase.wantNonPty {
				if gotSession == "" {
					t.Fatal("expected a generated session header")
				}
			} else if gotSession != testCase.wantExact {
				t.Fatalf("session header = %q, want %q", gotSession, testCase.wantExact)
			}
		})
	}
}
