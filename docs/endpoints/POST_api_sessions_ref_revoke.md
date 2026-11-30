# POST /api/sessions/{ref}/revoke

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.
cannot end a session, including the one that issued it.

## Purpose

Sign one device out. Revoking your own row is how a client learns the session ended: the
cookie stops verifying on the next request, and the middleware answers `401`.

## Upstream

The sessions screen, one button per row.

## Downstream

`Module.Auth.Revoke` → `Repository.Sqlite.RevokeSession`: `revoked_at` is stamped and one
`session` `sign_out` row is appended to `audit_log`, in the same transaction. The row is
never deleted.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `ref` | path | yes | 32 lowercase hex characters; anything else is `422` |

## Body

None.

## Response

`200` with the revoked row:

`{"ref":"…","user_agent":"…","created_at":"…","last_used_at":"…","expires_at":"…","revoked_at":"2026-02-14T19:00:00Z"}`

## Errors

`404 not_found` (no such session ref); `422 invalid_request` (a malformed ref);
`401 unauthorized`; `403 forbidden`; `500 internal_error`.

## Limitations

Revoking an already-revoked session is `404`, not a second success: `revoked_at` is
written once, so the journal cannot claim two sign-outs for one row. The credential is not
erased from any cache because there is none — verification always reads the row.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Browser
    participant H as Revoke handler
    participant A as Auth module
    participant DB as SQLite
    UI->>H: POST /api/sessions/{ref}/revoke
    H->>H: bindPath(ref)
    H->>A: Revoke(ref)
    A->>DB: UPDATE sessions SET revoked_at WHERE ref = ? AND revoked_at IS NULL
    alt no live row
        A-->>H: not found
        H-->>UI: 404 not_found
    else revoked
        A->>DB: audit session sign_out
        A->>DB: SELECT the row back
        A-->>H: session
        H-->>UI: 200 sessionResponse
    end
```
