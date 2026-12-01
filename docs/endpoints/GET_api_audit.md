# GET /api/audit

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Read the journal: one append-only row per state change, newest first.

## Upstream

The audit screen, an operator asking "who reversed this entry", a script diffing a backup.

## Downstream

`Module`-free: `Repository.Sqlite.ListAudit` under one span, one `WHERE` per filter, cursor
on `audit_log.id`. Rows are never written here.

## Path / query params

| param | notes |
| --- | --- |
| `entity_kind` | `account`, `payee`, `recurring_rule`, `ledger_entry`, `capture`, `categorization_rule`, `setting`, `api_token`, `system` |
| `entity_ref` | the row's ref; a `setting` has none (its key is in `to.key`) |
| `action` | `create`, `update`, `reverse`, `approve`, `reject`, `retry`, `advance`, `generate`, `revoke`, `start` |
| `actor_kind` | `user` (a person or a token — its ref is in `actor_ref`), `worker`, `system` |
| `actor_ref` | one credential's ref: a token's or a session's, 32 hex. Answers "what did this credential write", which is what the token and session screens show. Usage stamps are not journaled, so a credential that only read leaves nothing here |
| `from`, `to` | `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` (`:SS`, or full RFC3339), read in `APP_TIMEZONE`; a bare `from` starts that day, a bare `to` covers all of it, so `to=2026-02-14` includes every row written on the 14th, and `to=2026-02-14T09:30` stops at half past nine |
| `cursor`, `limit` | the shared paging (default 50, max 200) |

## Body

None.

## Response

`200` with the list envelope: `{"audit": [...], "meta": {...}}`. Each row carries `ref`,
`entity_kind`, `entity_ref`, `action`, `actor_kind`, `actor_ref`, `from` and `to` as JSON
objects (omitted when the change had no payload) and `at`.

## Errors

`422 invalid_request` for a malformed date, an unknown kind, action or actor kind (the
filter table is a closed set), or a non-ref cursor.

## Limitations

Read-only: there is no route that edits or deletes a journal row, and none that appends one
by hand. The journal does not include import/export job steps (their own
`import_events`/`export_events` are the record), artifact rows or the worker heartbeat.
Every process boot does append one `system`/`start` row (`actor_kind=system`) with
`service`, `version`, `schema_version` and UTC `started_at` in `to`, so release evidence
survives a restart even though `/healthz` reports only the current process.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Audit handler
    participant DB as SQLite
    C->>H: GET /api/audit?entity_kind=ledger_entry&from=2026-02-01
    H->>H: bind + validate the closed filter sets
    H->>DB: SELECT ... WHERE entity_kind = ? AND at >= ? ORDER BY id DESC LIMIT n+1
    DB-->>H: rows
    H-->>C: 200 {audit: [...], meta: {limit, has_more, next_cursor}}
```
