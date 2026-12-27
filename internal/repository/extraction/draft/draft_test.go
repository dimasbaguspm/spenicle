package draft_test

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/repository/extraction/draft"
)

func TestEmbeddedSchemaMatchesThePublishedDocument(t *testing.T) {
	documented, err := os.ReadFile(filepath.Join("..", "..", "..", "..", "docs", "snaptojson-schema.json"))
	if err != nil {
		t.Fatalf("read documented schema: %v", err)
	}

	if !bytes.Equal(bytes.TrimSpace(documented), bytes.TrimSpace(draft.Schema())) {
		t.Fatal("the embedded draft schema and docs/snaptojson-schema.json drifted apart")
	}
}

func TestSystemPromptCarriesTheSchemaAndTheRules(t *testing.T) {
	prompt := draft.SystemPrompt()

	for _, want := range []string{`"merchant"`, `"occurred_on"`, "minor units", "final charge", "Omit fields"} {
		if !strings.Contains(prompt, want) {
			t.Fatalf("prompt is missing %q", want)
		}
	}
}

func TestExtractJSON(t *testing.T) {
	tests := []struct {
		name    string
		content string
		want    string
		wantErr bool
	}{
		{name: "bare object", content: `{"merchant":"Kopi"}`, want: `{"merchant":"Kopi"}`},
		{
			name:    "fenced object",
			content: "```json\n{\"merchant\":\"Kopi\"}\n```",
			want:    `{"merchant":"Kopi"}`,
		},
		{
			name:    "prose around the object",
			content: "Here is the receipt:\n{\"merchant\":\"Kopi\"}\nThanks.",
			want:    `{"merchant":"Kopi"}`,
		},
		{name: "empty answer", content: "  ", wantErr: true},
		{name: "not json", content: "no receipt here", wantErr: true},
		{name: "array is not an object", content: `[1,2]`, wantErr: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			raw, err := draft.ExtractJSON(testCase.content)
			if (err != nil) != testCase.wantErr {
				t.Fatalf("error = %v, wantErr = %v", err, testCase.wantErr)
			}

			if !testCase.wantErr && string(raw) != testCase.want {
				t.Fatalf("raw = %s, want %s", raw, testCase.want)
			}
		})
	}
}

func TestValidate(t *testing.T) {
	tests := []struct {
		name       string
		data       string
		wantValid  bool
		wantPtrs   []string
		wantAnyErr bool
	}{
		{
			name: "complete receipt is valid",
			data: `{"merchant":"KOPI KENANGAN","occurred_on":"2026-11-29","currency":"IDR",
				"total":"25000","subtotal":"22000","tax":"3000",
				"items":[{"description":"Kopi Susu","amount":"25000","quantity":1}],
				"payment_method":"BCA","reference":"INV/1","extra":"allowed"}`,
			wantValid: true,
		},
		{
			name:      "missing required fields",
			data:      `{}`,
			wantPtrs:  []string{"/merchant", "/occurred_on", "/currency", "/total"},
			wantValid: false,
		},
		{
			name:      "float total is refused, not rounded",
			data:      `{"merchant":"K","occurred_on":"2026-11-29","currency":"IDR","total":"25000.0"}`,
			wantPtrs:  []string{"/total"},
			wantValid: false,
		},
		{
			name:      "numeric total is not a string",
			data:      `{"merchant":"K","occurred_on":"2026-11-29","currency":"IDR","total":25000}`,
			wantPtrs:  []string{"/total"},
			wantValid: false,
		},
		{
			name:      "bad day and lowercase currency",
			data:      `{"merchant":"K","occurred_on":"29-11-2026","currency":"idr","total":"1"}`,
			wantPtrs:  []string{"/occurred_on", "/currency"},
			wantValid: false,
		},
		{
			name:      "negative quantity and bad item amount",
			data:      `{"merchant":"K","occurred_on":"2026-11-29","currency":"IDR","total":"1","items":[{"description":"A","amount":"1.5","quantity":0}]}`,
			wantPtrs:  []string{"/items/0/amount", "/items/0/quantity"},
			wantValid: false,
		},
		{
			name:      "items must be an array",
			data:      `{"merchant":"K","occurred_on":"2026-11-29","currency":"IDR","total":"1","items":{}}`,
			wantPtrs:  []string{"/items"},
			wantValid: false,
		},
		{
			name:       "not an object",
			data:       `[]`,
			wantPtrs:   []string{""},
			wantAnyErr: true,
			wantValid:  false,
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			valid, violations := draft.Validate(json.RawMessage(testCase.data))
			if valid != testCase.wantValid {
				t.Fatalf("valid = %v, want %v (violations %+v)", valid, testCase.wantValid, violations)
			}

			pointers := map[string]bool{}
			for _, violation := range violations {
				pointers[violation.Pointer] = true
			}

			for _, want := range testCase.wantPtrs {
				if !pointers[want] {
					t.Fatalf("violations = %+v, want pointer %q", violations, want)
				}
			}
		})
	}
}
