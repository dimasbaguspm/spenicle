# GET /api/sessions

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.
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

| name | type | required | notes |
| --- | --- | --- | --- |
| `cursor` | string | no | the `ref` of the last row of the previous page; 32 lowercase hex, anything else is `422` |
| `limit` | int | no | 0–200, default 50; `0` means the default |

Newest first, keyed on the row id: a page continues strictly after the cursor row, so a
sign-out between two pages cannot make a row repeat or disappear.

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
  "meta": { "limit": 50, "has_more": false }
}
```

`revoked_at` appears on a row that was signed out; `last_used_at` is absent until the
session has been used for the first time.

## Errors

`401 unauthorized`, `403 forbidden`, `422 invalid_request` (a malformed `cursor` or a
`limit` outside 0–200), `500 internal_error`.

## Limitations

Newest first by row id, not by `last_used_at`: the id is the ordering key and is stable, so a
cursor survives a request rewriting `last_used_at` in between. There is no filter on status:
a revoked row is listed, because the sign-out is a fact worth reading.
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
