# GET /api/intake/messages/{ref}

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

One mail, open: the subject, the sender, the day it arrived, and the words the poll stored.
This is the only route that returns a body, which is why the listing does not.

## Upstream

The reader pane at `/manage/mail/messages/{ref}`: a row in the mailbox list a person clicked.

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
{"ref":"<32 hex>","source":"gmail","handle":"18c…","thread_ref":"18c…",
 "message_id_header":"<abc@bank.example>","provider_revision":"1042",
 "subject":"Your receipt","from_address":"receipts@shop.example","from_name":"Coffee Shop",
 "snippet":"Thanks for your order Total 25000","body":"Thanks for your order\nTotal 25000",
 "received_at":"2026-02-14T09:00:00Z","observed_at":"2026-02-14T09:05:00Z",
 "status":"captured","attempts":0,"last_synced_at":"2026-02-14T09:05:00Z",
 "watch":{"kind":"sender","pattern":"bank.example"},"capture_ref":"<32 hex>",
 "attachment":{"filename":"receipt.pdf","content_type":"application/pdf","bytes":48213}}
```

`status` is `captured`, `skipped`, `failed` or `gone`; `skip_reason` names why a skip happened
(`no_body`, `duplicate`), `last_error` carries what the provider said on a failed read, and
`superseded_by` points at the reference that replaced this one after a refresh. `body` is the
capped plaintext (16 KiB) the poll reduced the message to, text/plain first and HTML reduced to
its words. `content_purged_at` appears once the retention window cleared it, and `body` is empty
on that row. `attachment` is metadata only — the file is the capture's artifact, downloaded
through `GET /api/captures/{capture_ref}/artifact`.

## Errors

- `404 not_found` — no reference with that ref.
- `422 invalid_request` — the ref is not 32 lowercase hex.
- `500 internal_error` — the read failed.

## Limitations

- The body is **not** the sealed copy: a captured mail also has its text sealed inside
  `capture_payloads.raw_text`, which is what the capture screen reads.
- An attachment is metadata here. The file itself is the capture's artifact, so
  `GET /api/captures/{ref}/artifact` is the download, and a reclaimed artifact simply stops
  appearing.
- After `APP_MAIL_RETENTION` the words are gone; the row and its evidence are not.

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
        M-->>H: row with body
        H-->>C: 200 subject, from, body, capture_ref
    end
```
