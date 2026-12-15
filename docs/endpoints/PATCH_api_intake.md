# PATCH /api/intake

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so a scoped token is refused even with `admin` or `*`.

## Purpose

Turn polling on or off and replace the watchlist. One action, both fields, sealed at rest.

## Upstream

The mailbox screen's watchlist editor at `/manage/mail`.

## Downstream

`Module.Intake.Configure` → normalise → seal → `Repository.Sqlite.SetSetting`, which appends
one `audit_log` row in the same transaction.

## Path / query params

None.

## Body

| field | type | rules |
|---|---|---|
| `enabled` | boolean | — |
| `watchlist` | array | ≤ 50 entries; each `kind` is `sender` or `subject`, `pattern` ≤ 200 characters, `enabled` defaults to true |

Absolute values only: the whole watchlist is replaced, never merged. Patterns are trimmed
and lowercased, blanks and duplicates are dropped, and an unknown `kind` is refused. A watch
with `enabled: false` is kept but neither searched for nor used to file a mail.

## Response

**200** `{"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}` — the
stored configuration, not the request echoed back.

## Errors

- `422 no_watchlist` — `enabled` is true with an empty watchlist. An instance that polls
  nothing is not a valid state; disable it instead.
- `422 invalid_request` — the body does not match the table above.
- `500 internal_error` — sealing or the write failed.

## Limitations

- Watch entries carry no ref: the list is one setting, so the client keys on `kind` +
  `pattern`. At 50 entries that is enough, and it keeps the journal to one row per save.
- `sender` watches match a whole domain when the pattern starts with `@`, and a whole
  address otherwise. `subject` watches are quoted phrases.
- A save never triggers a poll; `POST /api/intake/run` does, and the worker polls on its
  own 15-minute cadence.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant S as Settings screen
    participant H as Intake handler
    participant M as intake module
    participant DB as SQLite
    S->>H: PATCH /api/intake {enabled, watchlist}
    H->>M: Configure()
    alt enabled with no watch
        M-->>H: ErrNoWatchlist
        H-->>S: 422 no_watchlist
    else valid
        M->>M: normalise + seal
        M->>DB: SetSetting('intake', sealed) + audit row
        M-->>H: stored Config
        H-->>S: 200 enabled, watchlist
    end
```
