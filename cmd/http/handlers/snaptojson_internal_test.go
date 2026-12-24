package handlers

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestSnapToJSONResponseNeverCarriesTheAPIKey(t *testing.T) {
	secret := "sjs_never_echo_me"
	schemaID := "0123456789abcdef0123456789abcdef"
	body, err := json.Marshal(toSnapToJSONResponse(entity.SnapToJSON{
		APIKey: secret, SchemaID: schemaID,
	}))
	if err != nil {
		t.Fatalf("encode payload: %v", err)
	}

	if strings.Contains(string(body), secret) || strings.Contains(string(body), "api_key") {
		t.Fatalf("payload leaks the key: %s", body)
	}

	var fields map[string]any
	if decodeErr := json.Unmarshal(body, &fields); decodeErr != nil {
		t.Fatalf("decode payload: %v", decodeErr)
	}

	if fields["enabled"] != true {
		t.Fatalf("enabled = %v, want true", fields["enabled"])
	}

	if fields["schema_id"] != schemaID {
		t.Fatalf("schema_id = %v, want %q", fields["schema_id"], schemaID)
	}

	if len(fields) != 2 {
		t.Fatalf("fields = %v, want enabled and schema_id", fields)
	}
}
