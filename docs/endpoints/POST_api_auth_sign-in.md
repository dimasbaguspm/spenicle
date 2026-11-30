# POST /api/auth/sign-in

**Auth.** **Public** — this is the one route that needs no credential, because it is how a
client earns one. It is `public`, so a token or a session reaching it changes nothing.

## Purpose

Exchange the instance password for a session cookie. One call is one device: repeating it
from the same browser makes a second row, which is why a laptop and a phone are two rows
and can be signed out one at a time.

## Upstream

The sign-in screen. It is also what the setup wizard calls right after
[`POST /api/setup`](./POST_api_setup.md), so the browser that claimed the instance is
already signed in.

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

`401 invalid_password` (wrong password); `409 setup_required` (no owner row yet: the
instance is unclaimed, so `POST /api/setup` is the screen to show);
`422 invalid_request` (missing or empty `password`); `400 invalid_json`.

## Limitations

One account, so there is no username and no second factor. There is no rate limit inside
the process: put the instance behind a reverse proxy if it is reachable from an untrusted
network. `last_used_at` and `expires_at` are rewritten at most every five minutes, so a
busy tab does not take the SQLite write lock on every request. The email and the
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
    H->>A: HasUser()
    alt no owner row
        A-->>H: none
        H-->>UI: 409 setup_required
    else claimed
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
    end
```
