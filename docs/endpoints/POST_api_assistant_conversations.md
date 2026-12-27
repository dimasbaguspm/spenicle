# POST /api/assistant/conversations

**Auth.** **The root credential only.**

## Purpose

Start a conversation. An optional `title` is 1–80 characters; an empty title stores `New chat`, which the first message replaces with its first line.

## Body

`{"title":"…"}` (or `{}`).

## Response

**201** `{"ref":"…","title":"…","created_at":"…","updated_at":"…","messages":[],"proposals":[]}`.

## Errors

- `400 invalid_json`, `422 invalid_request` (title too long), `401`, `403`, `500`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Assistant screen
    participant H as Assistant handler
    participant M as assistant module
    participant DB as SQLite
    UI->>H: POST /api/assistant/conversations {}
    H->>M: CreateConversation()
    M->>DB: INSERT assistant_conversations
    H-->>UI: 201 conversation
```
