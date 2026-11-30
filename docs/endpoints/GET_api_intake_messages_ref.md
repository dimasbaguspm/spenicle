# GET /api/intake/messages/{ref}

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

One mail reference: which provider message produced which capture, what happened to it, and
the handle a refresh would use. It carries no mail content — the body is sealed in the capture.

## Upstream

The settings screen's intake list, and a log line that named a reference.

## Downstream

`Module.Intake.MessageByRef` → `Repository.Sqlite.MailMessageByRef`.

## Path / query params

| name | notes |
| --- | --- |
| `ref` | the mail reference (32 lowercase hex) |

## Body

None.

## Response

**200**

```json
{"ref":"<32 hex>","source":"gmail","handle":"18c…","thread_ref":"18c…","message_id_header":"<abc@bank.example>",
 "provider_revision":"1042","received_at":"2026-02-14T09:00:00Z","observed_at":"2026-02-14T09:05:00Z",
 "status":"captured","last_synced_at":"2026-02-14T09:05:00Z"}
```

`status` is `captured`, `skipped`, `failed` or `gone`; `skip_reason` names why a skip happened
(`sender_not_allowed`, `no_body`, `duplicate`), and `superseded_by` points at the reference that replaced this one
after a refresh. `thread_ref` is the provider's thread handle and is omitted when the
adapter reports none.

## Errors

- `404 not_found` — no reference with that ref.
- `422 invalid_request` — the ref is not 32 lowercase hex.
- `500 internal_error` — the read failed.

## Limitations

- Use `GET /api/intake/messages` for the list; this route addresses one known ref.
- `capture_ref` is the capture this mail became, omitted until one exists; the capture is
  reached through `GET /api/captures/{ref}`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Intake handler
    participant M as intake module
    participant DB as SQLite
    C->>H: GET /api/intake/messages/{ref}
    H->>H: bindPath(ref)
    H->>M: MessageByRef(ref)
    M->>DB: SELECT mail_messages WHERE ref = ?
    alt no row
        M-->>H: found = false
        H-->>C: 404 not_found
    else found
        M-->>H: reference row
        H-->>C: 200 row
    end
```
