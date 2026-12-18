package handlers

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestSnapToJSONResponseNeverCarriesTheAPIKey(t *testing.T) {
	secret := "sjs_never_echo_me"
	body, err := json.Marshal(toSnapToJSONResponse(entity.SnapToJSON{APIKey: secret}))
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

	if len(fields) != 1 {
		t.Fatalf("fields = %v, want only enabled", fields)
	}
}
