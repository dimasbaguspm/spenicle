# GET /api/assistant/conversations/{ref}

**Auth.** **The root credential only.**

## Purpose

One conversation with its messages (oldest first) and proposals (pending, applied or rejected).

## Response

**200** the conversation, `messages` and `proposals` arrays. A proposal carries `kind`, its `payload` (for `import_fixes`: `batch_ref`, `fixes` and optional `commit`), `status`, optional `result_ref` and `decided_at`.

## Errors

- `404 not_found`, `401`, `403`, `500`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Assistant screen
    participant H as Assistant handler
    participant M as assistant module
    participant DB as SQLite
    UI->>H: GET /api/assistant/conversations/{ref}
    H->>M: GetConversation(ref)
    M->>DB: conversation + messages + proposals
    H-->>UI: 200 conversation
```
