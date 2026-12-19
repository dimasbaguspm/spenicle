# POST /api/tokens

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Mint a named, scoped, non-root credential for an agent, a shortcut or a cron job.

## Upstream

The Manage / Devices & access screen, or `curl` carrying the root credential.

## Downstream

`Module.Tokens.Create`: trim the name, validate every scope against the closed set
(`entity.KnownScope`), generate 32 random bytes, `sealer.Digest` the plaintext, then
`Repository.Sqlite.InsertToken` in one transaction (row + journal `api_token/create`, actor
`user`).

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | yes | 1–100 characters, `iphone-shortcut` |
| `scopes` | string[] | yes | 1–20 entries from the documented scope table; `admin` and `*` cover every scoped route |
| `expires_at` | date-time | no | RFC3339 timestamp; a token past it answers `401 unauthorized` |

## Response

`201` with `ref`, `name`, `preview` (`spl_ab12…9f3c`), `scopes`, `created_at`, `expires_at`
when set, and **`token`** — the plaintext, returned here and nowhere else, ever.

## Errors

`401 unauthorized` when the presented credential is not the instance password; `409 setup_required`
when the instance has no password yet — there is nothing to sign in against, so the client is sent to
`POST /api/setup` to claim it; `422 invalid_request` for an empty name, an unknown scope or a bad
`expires_at`.

## Limitations

`expires_at` is optional: without it a token lives until `POST /api/tokens/{ref}/revoke`; past
it the credential answers `401 unauthorized`. `last_used_at` is stamped by the identity
middleware at most once a minute (a best-effort usage stamp that never fails the request),
not here.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client (root)
    participant H as Tokens handler
    participant T as Tokens module
    participant DB as SQLite
    C->>H: POST /api/tokens {name, scopes, expires_at?}
    H->>H: bindBody (unknown fields refused) + validate scopes
    H->>T: Create({name, scopes, expires_at})
    T->>T: 32 random bytes, plaintext = "spl_…"
    T->>DB: BEGIN; INSERT api_tokens(token_hash = HMAC(secret, plain), scopes, expires_at); journal; COMMIT
    T-->>H: token, plaintext
    H-->>C: 201 {ref, name, scopes, created_at, expires_at?, token}
```
