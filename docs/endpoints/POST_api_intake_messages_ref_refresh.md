# POST /api/intake/messages/{ref}/refresh

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Ask the provider for one message again and record what changed. This is how an amended mail
becomes a fresh capture, and how a deleted one is marked instead of silently kept.

## Upstream

An operator re-reading one mail, or an agent that wants the latest state of a reference.

## Downstream

`Module.Intake.Refresh` → `Repository.Mailbox.Fetch` (one message) → `Module.Captures.Create`
when the revision moved → `Repository.Sqlite.UpdateMailMessage` to stamp the outcome.

## Path / query params

| name | notes |
| --- | --- |
| `ref` | the mail reference (32 lowercase hex) |

## Body

None.

## Response

**200** the same shape as `GET /api/intake/messages/{ref}`.

Behaviour, by what the provider answers:

| provider | outcome |
| --- | --- |
| same revision | the stored row, with its subject, sender and body rewritten (a purged body stays empty), and `last_synced_at` moved |
| newer revision | a **new** row whose ref is returned; the old row gets `superseded_by` |
| message gone | the stored row, `status: gone` |
| call failed | the row is still updated (`attempts` incremented, the error recorded, `last_synced_at` moved), then the failure is returned: the route answers `500 internal_error`, not the row |

## Errors

- `404 not_found` — no reference with that ref.
- `422 invalid_request` — the ref is not 32 lowercase hex.
- `500 internal_error` — the provider call failed. The stored row is updated first, but the response is the error; only `message gone` answers `200` with the stored row.

## Limitations

- A refresh never mutates a capture and never touches the ledger: the new revision is a new
  capture that still needs approval.
- A same-revision refresh never restores a body or snippet that `APP_MAIL_RETENTION` already
  purged (`content_purged_at` stays set and the words stay gone).
- An amendment is detected by the provider's revision handle, not by comparing content, so a
  provider that does not move its revision will report `unchanged`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Intake handler
    participant M as intake module
    participant P as Mailbox adapter
    participant Q as captures module
    participant DB as SQLite
    C->>H: POST /api/intake/messages/{ref}/refresh
    H->>M: Refresh(ref, now)
    M->>DB: MailMessageByRef(ref)
    alt unknown ref
        M-->>H: ErrNotFound
        H-->>C: 404 not_found
    else known
        M->>P: Refresh(message_ref)
        alt gone
            M->>DB: Update(status = gone)
            M-->>H: row
        else same revision
            M->>DB: Update(last_synced_at)
            M-->>H: row
        else newer revision
            M->>Q: Create(kind = email)
            M->>DB: InsertMailMessage + supersede the old row
            M-->>H: fresh row
        end
        H-->>C: 200 row
    end
```
