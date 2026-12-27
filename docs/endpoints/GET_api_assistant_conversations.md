# GET /api/assistant/conversations

**Auth.** **The root credential only.**

## Purpose

Every assistant conversation, newest first, with its title and timestamps. Messages and proposals stay on the detail route.

## Response

**200** `{"conversations":[{"ref":"…","title":"…","created_at":"…","updated_at":"…"}]}`

Empty lists are `[]`. At most 50 conversations are returned.

## Errors

- `401`, `403`, `500`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Assistant screen
    participant H as Assistant handler
    participant M as assistant module
    participant DB as SQLite
    UI->>H: GET /api/assistant/conversations
    H->>M: ListConversations(50)
    M->>DB: SELECT assistant_conversations ORDER BY updated_at DESC
    H-->>UI: 200 conversations
```
