# POST /api/intake/run

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group.

## Purpose

Poll the mailbox once, now: the same path the worker runs on its 15-minute cadence.

## Upstream

The mailbox screen's "Poll now" button at `/manage/mail`, and an operator proving a grant works.

## Downstream

`Module.Intake.Poll` → `Repository.Gmail.List` (the watchlist as the provider's query) →
`Repository.Sqlite.KnownMailRefs` → `Repository.Gmail.Fetch` per unseen handle →
`Module.Captures.Create` for the ones with something to read.

## Path / query params

None.

## Body

None.

## Response

**200** `{"indexed":1,"captured":1,"skipped":0,"failed":0,"unchanged":0}`

- `indexed` — new mail rows stored this run, whatever became of them.
- `captured` — rows that also produced a capture.
- `skipped` — rows stored without a capture: no body, or a capture the dedupe key already knew.
- `failed` — a handle the provider refused, recorded as a row with its error.
- `unchanged` — handles already stored, which were never fetched again.

## Errors

- `409 intake_disabled` — polling is off, or the watchlist is empty. Both mean the same
  thing to a caller: there is nothing to search for.
- `502`-class vendor failures surface as `500 internal_error` with the cause in the log; a
  single message the provider refuses is a `failed` count, not a failed run.

## Limitations

- One listing call plus one read per unseen message. A re-poll of a known handle costs no
  vendor call at all.
- The provider reads `after:` as a **date**, so the request asks for the last two days and the
  handle diff is what makes the run exact. Freshness is the cadence, not the query.
- Nothing here posts to the ledger. Approval does.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Intake handler
    participant M as intake module
    participant G as Gmail
    participant DB as SQLite
    participant CAP as captures
    C->>H: POST /api/intake/run
    H->>M: Poll(now)
    M->>DB: Setting 'intake'
    alt off, or nothing watched
        H-->>C: 409 intake_disabled
    else configured
        M->>G: messages.list q=after:(watchlist)
        G-->>M: handles
        M->>DB: which handles are already stored
        loop every unseen handle
            M->>G: messages.get?format=raw
            M->>CAP: Create(kind=email, raw text, first PDF/image)
            M->>DB: mail_messages row with subject, sender, body
        end
        M-->>H: Result
        H-->>C: 200 indexed, captured, skipped, failed, unchanged
    end
```
