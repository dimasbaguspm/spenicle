# POST /api/password

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.
## Purpose

Rotate the instance password. Every session dies with it, so the client signs in again;
an optional `token` in the body mints an API token in the same call.

## Upstream

The forced change screen after the first sign-in.

## Downstream

`Module.Auth.SetPassword` → `entity.NewPasswordHash` → `UPDATE users` on the owner row, then `RevokeSessions` in the same write.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `current_password` | string | yes | verified first |
| `new_password` | string | yes | ≥ 8 characters, with a lower case letter, an upper case letter, a digit and a symbol |
| `token` | object | no | `{name, scopes, expires_at?}`, the same shape `POST /api/tokens` takes; when present the plaintext is returned once in this response |

## Response

Without `token`:
`{"base_currency":"IDR","timezone":"UTC","extraction_enabled":false,"ai_assistance":false}`

With `token`, the settings block plus the minted credential:
`{"base_currency":"IDR","timezone":"UTC","extraction_enabled":false,"ai_assistance":false,"token":{"ref":"…","name":"spenicle web","preview":"spl_ab12…9f3c","scopes":["admin"],"created_at":"…","token":"spl_…"}}`

## Errors

`401 invalid_password` (wrong current, or no password set); `422 invalid_request` for a
`new_password` under 8 or over 200 characters, and for one that leaves out a character
class (binding rejects it before the hash is made); `422 weak_password` when the trimmed
value fails the same rule; `400 invalid_json`; `429 rate_limited` with `Retry-After` after
repeated wrong `current_password` attempts (same limiter as sign-in: 5 per IP / 15 global per
minute, max 2 concurrent checks).

## Limitations

No history and no reuse check. The change revokes **every** session in the same
transaction, including the one that made the call, so the client signs in again with the
new password — that is the point, not a side effect. Bearer tokens are untouched: a token is
its own credential and is revoked from its own route. Without `token` the response carries
no credential; with `token` the client gets a replacement API token instead.

A fresh instance answers to the password its boot printed until
[`POST /api/setup`](./POST_api_setup.md) replaces it; after that this route is the way to
rotate it, and it is the onboarding wizard's last write.



---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant H as Password handler
    participant A as Auth module
    UI->>H: POST /api/password {current, new, token?}
    H->>A: SetPassword(current, new)
    A->>A: Authenticate(current)
    alt current wrong
        A-->>H: password does not match
        H-->>UI: 401 invalid_password
    else current ok, new too short
        H-->>UI: 422 weak_password
    else ok
        A->>A: hash the new password, update the owner row, revoke every session
        opt token asked
            H->>H: mint the scoped token, return its plaintext once
        end
        H-->>UI: 200 the settings block, token?
    end
```
