# POST /api/auth/sign-in

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.
client earns one. It is `public`, so a token or a session reaching it changes nothing.

## Purpose

Exchange the instance password for a session cookie. One call is one device: repeating it
from the same browser makes a second row, which is why a laptop and a phone are two rows
and can be signed out one at a time.

## Upstream

The sign-in screen. It is also what the onboarding wizard calls first: a fresh instance has no
session to claim its ledger with, so the wizard's first field takes the password the boot printed
and exchanges it here, then asks for the owner's own. This is the only route that accepts that
printed password.

## Downstream

`Module.Auth.SignIn` → verify the PBKDF2 hash (600k rounds, the slow path) →
`Module.Auth.Issue` → `Repository.Sqlite.InsertSession`, which journals a `session`
`sign_in` row in the same transaction. The plaintext credential is returned once, in the
`Set-Cookie` header, and the row keeps only its HMAC digest under `APP_SECRET`.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `password` | string | yes | 1–200 characters; trimmed before it is verified |

## Response

`Set-Cookie: spenicle_session=<credential>; Path=/; HttpOnly; SameSite=Lax; Max-Age=7776000`

`Secure` is added when the request arrived over TLS, or behind a proxy that says
`X-Forwarded-Proto: https`. On a plain-HTTP LAN instance it is left off: a `Secure` cookie
over `http://` is one the browser never sends back, which would lock the user out.

The credential is **never** in the body:

`{"ref":"…","user_agent":"Mozilla/5.0 …","created_at":"2026-02-14T09:00:00Z","expires_at":"2026-05-15T09:00:00Z"}`

## Errors

`401 invalid_password` (wrong password); `422 invalid_request` (missing or empty `password`);
`400 invalid_json`; `429 rate_limited` with `Retry-After` after 5 failed attempts from one IP
or 15 overall within a minute, or while 2 PBKDF2 checks are already in flight. There is no `409`
here: the boot always writes an owner row, so there is always a password to check against.
`409 setup_required` on other routes only fires when that row is missing anyway, which means the
database was replaced under a running process.

## Limitations

One account, so there is no username and no second factor. Password checks share an in-memory
limiter with password changes and database confirmation: 5 failed attempts per client IP and 15
overall per minute, at most 2 concurrent PBKDF2 checks; a blocked attempt answers
`429 rate_limited` with `Retry-After`. It resets on restart, and behind a reverse proxy every
client shares the proxy's `RemoteAddr`, so keep that in mind if the instance is exposed to an
untrusted network. Session `last_used_at` and `expires_at` are rewritten at most every five
minutes, so a busy tab does not take the SQLite write lock on every request. The email and the
`user_agent` are recorded as sent — the IP is `r.RemoteAddr`, so behind a proxy that is the
proxy's address.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Browser
    participant H as SignIn handler
    participant A as Auth module
    participant DB as SQLite
    UI->>H: POST /api/auth/sign-in {password}
    H->>A: SignIn(password, device)
    A->>DB: SELECT users
    A->>A: verify PBKDF2 (600k rounds)
    alt wrong password
        A-->>H: password does not match
        H-->>UI: 401 invalid_password
    else ok
        A->>DB: INSERT sessions (digest, expires_at) + audit sign_in
        A-->>H: session, plaintext credential
        H-->>UI: 200 session + Set-Cookie
    end
```
