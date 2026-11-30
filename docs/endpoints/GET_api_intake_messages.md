# GET /api/intake/messages

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

The mail references, newest first: what was polled, what each mail became, and what to refresh.
No mail content — the body stays sealed in the capture.

## Upstream

The settings screen's intake panel, and an agent auditing why a mail did not become a capture.

## Downstream

`Module.Intake.Messages` → `Repository.Sqlite.ListMailMessages` (one query, keyset paged).

## Path / query params

| name | type | default | notes |
| --- | --- | --- | --- |
| `status` | string | — | `captured`, `skipped`, `failed`, `gone` |
| `source` | string | — | `gmail`; `imap` validates but no IMAP adapter is shipped |
| `cursor` | ref | — | return references older than the one with that ref |
| `limit` | int | 50 | max 200 — a larger value is `422 invalid_request`, never clamped |

## Body

None.

## Response

**200**

```json
{"messages":[{"ref":"<32 hex>","source":"gmail","handle":"18c…","thread_ref":"18c…",
  "status":"captured","received_at":"2026-02-14T09:00:00Z","observed_at":"2026-02-14T09:05:00Z",
  "last_synced_at":"2026-02-14T09:05:00Z"}],
 "meta":{"limit":50,"has_more":false}}
```

The same object `GET /api/intake/messages/{ref}` returns, inside the shared list envelope.

## Errors

- `422 invalid_request` — a `status` or `source` outside the enum, a `cursor` that is not a ref, or a `limit` over 200.
- `500 internal_error` — the read failed.

## Limitations

- Keyset paging by reference only; no date range and no sender filter — the sender is not stored (it lives in the sealed capture).
- A listing never triggers a poll: use `POST /api/intake/run` for that.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Intake handler
    participant M as intake module
    participant DB as SQLite
    C->>H: GET /api/intake/messages?status&source&cursor&limit
    H->>H: bindQuery, validate, clamp the limit
    H->>M: Messages(filter)
    M->>DB: SELECT mail_messages WHERE … ORDER BY id DESC LIMIT ? (limit + 1)
    M-->>H: rows
    H->>H: trim to limit, meta{limit, has_more, next_cursor}
    H-->>C: 200 messages, meta
```
