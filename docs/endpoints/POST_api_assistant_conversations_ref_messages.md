# POST /api/assistant/conversations/{ref}/messages

**Auth.** **The root credential only.**

## Purpose

Send one user message and run the assistant turn through the configured provider. The model may call read tools (`list_accounts`, `get_import`, `suggest_category`) and the proposal tool (`propose_import_fixes`), which only stores a pending proposal — no ledger or import row changes until the proposal is applied.

## Body

| field | type | rules |
|---|---|---|
| `text` | string | required, 1–8000 characters |
| `import_ref` | ref | optional 32-hex statement ref; appended to the stored user message as a statement reference |

## Response

**200** the updated conversation with the user message, the assistant reply and any pending proposals.

## Errors

- `409 assistant_not_configured` — no provider is selected or saved.
- `422 invalid_request` — empty/oversize text or malformed import ref.
- `404 not_found`, `401`, `403`, `500`.
- A provider failure is `500 internal_error` and stores neither message.

## Limitations

Synchronous, no streaming; the tool loop is capped at 8 steps. Tools only propose import row fixes and optional commit; every proposal needs explicit confirmation.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Assistant screen
    participant H as Assistant handler
    participant M as assistant module
    participant P as Provider
    participant I as Imports module
    UI->>H: POST .../messages {text, import_ref}
    H->>M: SendMessage()
    loop up to 8 tool steps
        M->>P: Chat(messages, tools)
        P-->>M: text or tool_calls
        opt get_import / propose_import_fixes
            M->>I: Get(ref)
            I-->>M: statement draft
        end
    end
    M->>M: store messages + pending proposals
    M-->>H: conversation
    H-->>UI: 200 conversation
```
