package handlers

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
)

const maxMetadataBytes = 16 << 10

// normalizeMetadata keeps any JSON object under the size cap, in compact form; null and an
// empty object are the same "nothing stored", so omitted metadata never appears on the wire.
func normalizeMetadata(raw json.RawMessage) (string, error) {
	trimmed := bytes.TrimSpace(raw)
	if len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null")) {
		return "", nil
	}

	if trimmed[0] != '{' {
		return "", errors.New("metadata must be a JSON object")
	}

	var object map[string]json.RawMessage
	if err := json.Unmarshal(trimmed, &object); err != nil {
		return "", fmt.Errorf("metadata: %w", err)
	}

	var compact bytes.Buffer
	if err := json.Compact(&compact, trimmed); err != nil {
		return "", fmt.Errorf("metadata: %w", err)
	}

	if compact.Len() > maxMetadataBytes {
		return "", fmt.Errorf("metadata is larger than %d bytes", maxMetadataBytes)
	}

	if bytes.Equal(compact.Bytes(), []byte("{}")) {
		return "", nil
	}

	return compact.String(), nil
}

func metadataOf(raw *json.RawMessage) (string, error) {
	if raw == nil {
		return "", nil
	}

	return normalizeMetadata(*raw)
}

func metadataValue(raw string) json.RawMessage {
	if raw == "" {
		return nil
	}

	return json.RawMessage(raw)
}
