# POST /api/databases/switch

**Auth.** **The root credential only** — a session cookie or none. `Authorization: Bearer <token>` is `403 forbidden`; no credential is `401 unauthorized`.

## Purpose

Switch the active database for this browser while keeping the shared login. The response sets `spenicle_db=<name>` for future requests; when the target differs from the active database, it also opens a fresh session inside the target database, sets `spenicle_session` to that new credential, and revokes the old database's session. The client then reloads to `/dashboard`.

## Upstream

The Switch button and the Create-and-switch flow on `/manage/databases`.

## Downstream

`Module.Auth.Authenticate` verifies the owner password first (403 `invalid_password` on mismatch, before any cookie or session changes); then `Manager.Exists` checks the target; `Manager.IssueSession` opens the target database lazily and calls `Module.Auth.Issue`, which inserts a session row in that database; the active database's current session is revoked by `Module.Auth.Revoke`; both cookies are written on the response.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | yes | 2–32 ASCII letters or digits, normalized to lowercase; must already exist |
| `password` | string | yes | 1–200 characters; the current owner password, checked before any switch |

The password confirmation was added after the route shipped in v1.15.0: older `{name}` callers now get `422 invalid_request` until they include `password`. Use the instance/root password (shared across databases), never an API token; `403 invalid_password` leaves the current session, cookie and active database unchanged.

## Response

`200 OK`:

```json
{
  "active": "business",
  "databases": [
    { "name": "default", "active": false },
    { "name": "business", "active": true }
  ]
}
```

`Set-Cookie: spenicle_db=business; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000` (plus `Secure` over TLS). When the target differs from the active database, `Set-Cookie: spenicle_session=<credential>; Path=/; HttpOnly; SameSite=Lax; Max-Age=7776000` too. Switching to the active database changes no cookie except `spenicle_db`.

## Errors

`400 invalid_json`; `401 unauthorized`; `403 forbidden` (not root); `403 invalid_password` (wrong confirmation password); `404 not_found` (target database does not exist); `422 invalid_request`; `429 rate_limited` with `Retry-After` after repeated wrong confirmation passwords (same limiter as sign-in: 5 per IP / 15 global per minute); `500 internal_error`.

## Limitations

There is one active-database cookie per browser, so other open tabs share the switch. Old database sessions are revoked on a successful switch; if revocation fails it is logged and the switch still returns the new session. API tokens are stored per database, so a token minted in one database does not authenticate against another. Google sign-in continues to use the active database's settings and issues its session there.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Browser
    participant H as Switch handler
    participant M as Manager
    participant A as Active DB
    participant T as Target DB
    UI->>H: POST /api/databases/switch {name, password} (cookie)
    H->>H: Auth.Authenticate(password) or 403 invalid_password
    H->>M: Exists(name)
    alt same database
        H-->>UI: 200 {active, databases}
    else different
        H->>M: IssueSession(name, device)
        M->>T: Auth.Issue → INSERT session
        M-->>H: new credential
        H->>A: Sessions.Revoke(current session)
        H-->>UI: 200 + Set-Cookie spenicle_db + spenicle_session
    end
```
