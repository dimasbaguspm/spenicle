# POST /api/auth/sign-out

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.
must still be able to clear it. The route carries no authority of its own — it can only
end the session the request itself presents.

## Purpose

Revoke this device's session and clear the cookie. The row stays, stamped with
`revoked_at`, so the journal keeps the fact that this device signed out.

## Upstream

The sign-out button in the settings screen and in the shell header.

## Downstream

`Module.Sessions.Verify` on the cookie → `Module.Auth.Revoke` →
`Repository.Sqlite.RevokeSession`, which appends one `session` `sign_out` row to
`audit_log` in the same transaction. A request without a cookie, or with one that no
longer verifies, skips all of it.

## Path / query params

None.

## Body

None.

## Response

`204 No Content`, plus
`Set-Cookie: spenicle_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`.

## Errors

`500 internal_error` only. Signing out is idempotent: no cookie, a revoked cookie and a
valid cookie all answer `204`, which is what makes it safe for a client to call on a
screen it reached with a stale cookie.

## Limitations

It ends **this** device. Ending the others is
[`GET /api/sessions`](./GET_api_sessions.md) plus one
[revoke](./POST_api_sessions_ref_revoke.md) per ref; a password change ends them all at
once. Bearer tokens are untouched: a token is its own credential and is revoked from
[`POST /api/tokens/{ref}/revoke`](./POST_api_tokens_ref_revoke.md).

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Browser
    participant H as SignOut handler
    participant A as Auth module
    participant DB as SQLite
    UI->>H: POST /api/auth/sign-out (cookie)
    alt no cookie
        H-->>UI: 204 + cookie cleared
    else cookie present
        H->>A: Verify(credential)
        alt revoked or expired
            A-->>H: not found
            H-->>UI: 204 + cookie cleared
        else live
            A->>DB: UPDATE sessions SET revoked_at + audit sign_out
            A-->>H: session
            H-->>UI: 204 + cookie cleared
        end
    end
```
