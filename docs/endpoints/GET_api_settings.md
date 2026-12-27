# GET /api/settings

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

What the shell reads instead of environment variables, and the owner's display name.

## Upstream

The Manage hub's instance facts; anything that needs to know whether extraction is on.

## Downstream

`Module.Settings.Load` → the sealed `settings` row, `Module.Auth.User` → the owner's name
from `users`.

## Path / query params

None.

## Body

None.

## Response

`{"name":"Ucup","base_currency":"IDR","timezone":"UTC","extraction_enabled":false,"ai_assistance":false}`

## Errors

None.

## Limitations

`name` is the only field [`PATCH /api/settings`](./PATCH_api_settings.md) accepts, and it is
decorative: it appears in no credential and in no journal key. `extraction_enabled` reflects
whether the active extraction provider in the sealed `extraction` setting has a saved, usable
configuration (a key, plus a `schema_id` for SnapToJSON; the legacy `snaptojson` row counts as a
fallback), and changes immediately when
`/api/settings/extraction` or `/api/settings/snaptojson` saves, switches or clears a provider;
no key is ever in this payload. `ai_assistance` reports whether the built-in assistant has a
saved OpenAI-compatible provider selected through [`PATCH /api/assistant`](./PATCH_api_assistant.md).
The two are independent: a configured extraction provider reports `extraction_enabled: true`
with `ai_assistance: false` until the assistant provider is chosen.
`base_currency` is chosen once by [`POST /api/setup`](./POST_api_setup.md) and locked
when that setup completes, even if it creates no opening entries;
[`PATCH /api/settings`](./PATCH_api_settings.md) refuses it as an unknown field. `timezone`
is **read-only**: it is set once, at the first boot, from `APP_TIMEZONE` (default `UTC`),
stored in the sealed `settings` row, and no request can change it. A later boot whose
`APP_TIMEZONE` disagrees with the stored value refuses to start, so the calendar
of the worker and the calendar the client reads can never drift apart.

`base_currency` and `timezone` are always in the body — no `omitempty` — in this route and
in every other payload that carries them (`GET /api/meta`, `POST /api/setup`,
`POST /api/password`, `GET /healthz`), so a client never has to guess a
missing default. Whether the instance has been claimed yet is not a setting: read
[`GET /api/bootstrap`](./GET_api_bootstrap.md) for that.



---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant H as Settings handler
    participant S as Settings module
    UI->>H: GET /api/settings
    H->>S: Load()
    S-->>H: settings
    H-->>UI: 200 base_currency, timezone, extraction_enabled, ai_assistance
```
