# GET /api/sessions

**Auth.** **Root only.** A token is `403 forbidden` ("this route needs the root credential"),
even with `admin` or `*`. In practice a session cookie is what calls it — listing the
devices is something the owner does from a browser.

## Purpose

Every device signed in to this instance, newest first, revoked rows included. It is what
makes multiple sessions manageable: one row per browser, each with its own ref, its own
`user_agent` and its own expiry.

## Upstream

The sessions screen in settings.

## Downstream

`Module.Auth.List` → `Repository.Sqlite.ListSessions`. A read: no span appends to
`audit_log`, and nothing touches the cookie.

## Path / query params

None. There is no `limit` and no `cursor`: the list is every row, and `meta.limit` reports
how many were answered (`has_more` is always false). A single-user instance has as many
sessions as it has devices.

## Body

None.

## Response

```json
{
  "sessions": [
    {
      "ref": "…",
      "user_agent": "Mozilla/5.0 (Macintosh …)",
      "created_at": "2026-02-14T09:00:00Z",
      "last_used_at": "2026-02-14T18:22:04Z",
      "expires_at": "2026-05-15T18:22:04Z"
    }
  ],
  "meta": { "limit": 1, "has_more": false }
}
```

`revoked_at` appears on a row that was signed out; `last_used_at` is absent until the
session has been used for the first time.

## Errors

`401 unauthorized`, `403 forbidden`, `500 internal_error`.

## Limitations

Newest first by row id, not by `last_used_at`: the id is the ordering key and is stable.
No paging: the whole list comes back, which is what a device list can afford.
A revoked row is kept forever, like every other row in this database, so the listing grows
with devices rather than with time.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Browser
    participant M as Identity middleware
    participant H as Sessions handler
    participant A as Auth module
    participant DB as SQLite
    UI->>M: GET /api/sessions (cookie)
    M->>A: Verify(credential)
    A->>DB: SELECT sessions by credential_hash
    A-->>M: session (root)
    M->>H: serve
    H->>A: List()
    A->>DB: SELECT * FROM sessions ORDER BY id DESC
    A-->>H: rows
    H-->>UI: 200 {sessions, meta}
```
