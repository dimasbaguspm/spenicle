# GET /api/intake/messages

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

The mail the watchlist brought in, newest first: who sent it, what it says, and the capture
it became. `q` searches the subject, the sender and the body in one pass.

## Upstream

The message inbox at `/manage/mail/messages`, split into a filterable list and a reader, and an
agent auditing why a mail did not become a capture.

## Downstream

`Module.Intake.Messages` → `Repository.Sqlite.ListMailMessages` (one query, keyset paged).

## Path / query params

| name | type | default | notes |
| --- | --- | --- | --- |
| `status` | string | — | `captured`, `skipped`, `failed`, `gone` |
| `source` | string | — | `gmail`; `imap` validates but no IMAP adapter is shipped |
| `q` | string | — | ≤ 100 characters; substring of subject, sender address, sender name, snippet or body |
| `from` | string | — | ≤ 200 characters; substring of the sender address or its display name |
| `watch` | string | — | the watch pattern that brought the mail in, exactly as stored |
| `since` | moment | — | a bare day, a local minute/second, or an RFC3339 instant; received on or after it |
| `cursor` | ref | — | return references older than the one with that ref |
| `limit` | int | 50 | max 200 — a larger value is `422 invalid_request`, never clamped |

`q` and `from` are case-insensitive substring matches, escaped so `%` and `_` are literals.

## Body

None.

## Response

**200**

```json
{"messages":[{"ref":"<32 hex>","source":"gmail","handle":"18c…",
  "subject":"Your receipt","from_address":"receipts@shop.example","from_name":"Coffee Shop",
  "snippet":"Thanks for your order Total 25000","status":"captured",
  "watch":{"kind":"sender","pattern":"bank.example"},
  "received_at":"2026-02-14T09:00:00Z","observed_at":"2026-02-14T09:05:00Z",
  "last_synced_at":"2026-02-14T09:05:00Z","capture_ref":"<32 hex>"}],
 "meta":{"limit":50,"has_more":false}}
```

The row is the same shape `GET /api/intake/messages/{ref}` returns, minus the body: a list of
fifty bodies would be megabytes. The body is one ref away.

## Errors

- `422 invalid_request` — a `status` or `source` outside the enum, a `cursor` that is not a ref, a `since` that is not a moment, or a `limit` over 200.
- `500 internal_error` — the read failed.

## Limitations

- Search is `LIKE`, not a full-text index. At a watchlist-sized mailbox that is milliseconds; an FTS5 table is the upgrade if it ever is not.
- After `APP_MAIL_RETENTION` (default 90 days) the body and snippet are cleared, so `q` still
  matches the subject and the sender but no longer the words inside the mail.
- The search reads five columns in one scan; a very large mailbox would want the FTS index
  before a heavier retention window.
- A listing never triggers a poll: use `POST /api/intake/run` for that.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Intake handler
    participant M as intake module
    participant DB as SQLite
    C->>H: GET /api/intake/messages?status&source&q&from&since&cursor&limit
    H->>H: bindQuery, validate, parse since, clamp the limit
    H->>M: Messages(filter)
    M->>DB: SELECT mail_messages WHERE (subject|from|snippet|body LIKE ?) ORDER BY id DESC LIMIT ? (limit + 1)
    M-->>H: rows
    H->>H: trim to limit, meta{limit, has_more, next_cursor}
    H-->>C: 200 messages, meta
```
