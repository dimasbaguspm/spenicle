package sqlite

import "encoding/json"

func metadataAudit(raw string) json.RawMessage {
	if raw == "" {
		return nil
	}

	return json.RawMessage(raw)
}
