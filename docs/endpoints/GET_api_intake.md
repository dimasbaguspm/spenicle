# GET /api/intake

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

The intake configuration: whether polling is on and what the poll searches for. The
credentials that back it are sealed elsewhere and are never echoed here.

## Upstream

The mailbox screen at `/manage/mail`, and the `mailbox` object of `GET /api/google` next to
it — one answers "what is watched", the other "is the mailbox authorised".

## Downstream

`Module.Intake.Config` → `Repository.Sqlite.Setting` for the `intake` key, opened with
`APP_SECRET`.

## Path / query params

None.

## Body

None.

## Response

**200** `{"enabled":false,"watchlist":[]}`

An instance that never configured intake answers the zero value: off, nothing watched. A
watch is `{"kind":"sender"|"subject","pattern":"…","enabled":true}`, lowercased and
de-duplicated on the way in; a watch stored before `enabled` existed reads as on. **An empty
watchlist polls nothing**, and so does a list where every watch is switched off.

## Errors

- `500 internal_error` — the sealed row could not be opened; the cause is logged, never sent.

## Limitations

- Two fields only. The 48h floor, the 50-handle burst and the 15-minute poll cadence are
  constants, not settings.
- No `last_polled_at`: the outcome of a run is the worker's log line, not a stored fact.
- A watch is matched by the provider's own query language, so the local instance does not
  see a mail the watch did not select.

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
        M->>M: open with APP_SECRET, decode, normalise the watchlist
        M-->>H: Config
    end
    H-->>S: 200 enabled, watchlist
```
