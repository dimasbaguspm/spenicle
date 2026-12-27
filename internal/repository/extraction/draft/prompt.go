// Package draft owns the extraction draft contract: the embedded schema, the backend
// prompt built from it, and the validator that turns any rail's answer into violations.
package draft

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"strings"
)

//go:embed schema.json
var schemaJSON []byte

const Version = "draft-v1"

func Schema() json.RawMessage {
	return append(json.RawMessage(nil), schemaJSON...)
}

// SystemPrompt is the one instruction every generic rail sends ahead of the document. The
// schema travels with it so the answer shape has one source of truth in the binary.
func SystemPrompt() string {
	return fmt.Sprintf(promptTemplate, strings.TrimSpace(string(schemaJSON)))
}

const promptTemplate = `You read one document for a personal expense tracker and return one JSON object.

Rules:
- Return only the JSON object. No prose before or after it, no code fence.
- Follow this JSON Schema exactly:
%s
- ` + "`merchant`" + ` is the payee printed on the document; do not translate it or guess a parent company.
- ` + "`occurred_on`" + ` is the day the money moved, from the document: YYYY-MM-DD. Never today's date.
- ` + "`currency`" + ` is the ISO 4217 code of the final charge. When the document shows both an
  original merchant amount and a card or bank charge in another currency, use the charged
  currency and amount. Omit it rather than guessing.
- ` + "`total`" + ` is the final charged amount.
- ` + "`total`" + `, ` + "`subtotal`" + `, ` + "`tax`" + ` and item ` + "`amount`" + ` are integers in
  minor units, written as strings (25000, never 250.00, never 25,000). Negative only for a
  refund.
- Omit fields the document does not show. Unknown extra keys are allowed.
- If the document is unreadable or is not a receipt or transaction, return {} with no invented values.`
