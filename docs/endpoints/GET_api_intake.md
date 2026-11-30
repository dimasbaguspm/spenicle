# GET /api/intake

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

The intake configuration: whether polling is on and which senders may become captures. The
credentials that back it are sealed elsewhere and are never echoed here.

## Upstream

The settings screen, and `GET /api/connections` next to it — one answers "what may be
polled", the other "is the mailbox authorised".

## Downstream

`Module.Intake.Config` → `Repository.Sqlite.Setting` for the `intake` key, opened with
`APP_SECRET`.

## Path / query params

None.

## Body

None.

## Response

**200** `{"enabled":false,"allowlist":[]}`

An instance that never configured intake answers the zero value: off, no allowlist. An
empty allowlist means *every* sender is accepted once polling is switched on.

## Errors

- `500 internal_error` — the sealed row could not be opened; the cause is logged, never sent.

## Limitations

- Two fields only. The poll interval, the 72h window and the 50-message burst are constants,
  not settings.
- No `last_polled_at`: the outcome of a run is the worker's log line, not a stored fact.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant S as Settings screen
    participant H as Intake handler
    participant M as intake module
    participant DB as SQLite
    S->>H: GET /api/intake
    H->>M: Config()
    M->>DB: SELECT v FROM settings WHERE k = 'intake'
    alt no row
        M-->>H: zero Config
    else sealed row
        M->>M: open with APP_SECRET, decode
        M-->>H: Config
    end
    H-->>S: 200 enabled, allowlist
```
