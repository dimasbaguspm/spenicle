# POST /api/intake/messages/{ref}/capture

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Turn a stored mail into a capture now, without waiting for a poll and without asking the provider
again. It is the manual door onto the same write the poll uses, so it can never post the ledger.

## Upstream

The message reader at `/manage/mail/messages/{ref}`, on a mail the poll left without a capture.

## Downstream

`Module.Intake.Capture` → `Repository.Sqlite.MailMessageByRef` → `Module.Captures.Create`
(the dedupe key is `mail:<message-id>`, exactly the poll's) → `Repository.Sqlite.UpdateMailMessage`
to point the row at the capture.

## Path / query params

| name | notes |
| --- | --- |
| `ref` | the mail reference (32 lowercase hex) |

## Body

None.

## Response

**200** the same shape as `GET /api/intake/messages/{ref}`, with `status: "captured"` and
`capture_ref` set.

The action is idempotent in both directions that matter:

| state of the mail | outcome |
| --- | --- |
| no capture, words stored | a capture is created and linked |
| already a capture | the same row, unchanged, and no second capture |
| no capture, no words | `422 nothing_to_capture`: there is nothing to read |
| capture existed under the same key | linked to it rather than refused |

## Errors

- `404 not_found` — no reference with that ref.
- `422 invalid_request` — the ref is not 32 lowercase hex.
- `422 nothing_to_capture` — the mail stored no body to turn into a capture.
- `500 internal_error` — the write failed.

## Limitations

- The capture it creates carries the stored plaintext body, not an attachment: a document was
  already given to the capture the poll made, if it made one.
- It never reads the provider, so a mail whose body was purged cannot be re-captured from here;
  `POST /api/intake/messages/{ref}/refresh` asks the provider, and that path may make a new row.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Intake handler
    participant M as intake module
    participant CAP as captures
    participant DB as SQLite
    C->>H: POST /api/intake/messages/{ref}/capture
    H->>M: Capture(ref, now)
    M->>DB: SELECT mail_messages WHERE ref = ?
    alt no row
        H-->>C: 404 not_found
    else already captured
        M-->>H: the same row
        H-->>C: 200 captured, capture_ref
    else no body
        H-->>C: 422 nothing_to_capture
    else capturable
        M->>CAP: Create(kind=email, raw_text, key=mail:<message-id>)
        CAP-->>M: the capture (created or already known)
        M->>DB: UPDATE mail_messages SET capture_ref, status='captured'
        H-->>C: 200 captured, capture_ref
    end
```
