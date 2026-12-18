# PATCH /api/settings

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Rename the owner. The display name is the one field that is not locked, because it
identifies nobody: it labels the ledger in the shell and appears in no credential, no
entry and no journal key.

## Upstream

The Manage hub's instance facts, and the onboarding wizard's first step (which sets the same name
through [`POST /api/setup`](./POST_api_setup.md)).

## Downstream

`Module.Auth.SetName` → `Repository.Sqlite.SetUserName`: one `UPDATE users SET name`, and
one `user` `update` row in `audit_log` carrying the old and new names, in the same
transaction. No session is revoked — a rename is not a credential change — and nothing is
re-sealed, because the name never lived in the settings blob.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | no | 1–80 characters, trimmed; absent or blank is `422 empty_patch` |

`base_currency` is **not** part of this request. The decoder refuses unknown fields, so
sending `{"base_currency":"USD"}` answers `400 invalid_json` — the currency can only be
chosen through `POST /api/setup`, whose completion marker locks it even when the ledger
is empty. `timezone` is refused the same way; it comes from `APP_TIMEZONE` and no request
can change it.

## Response

`200` with the whole settings block, so a client does not need a second read:
`{"name":"Ucup","base_currency":"IDR","timezone":"UTC","extraction_enabled":false,"ai_assistance":false}`

## Errors

`400 invalid_json` for any other field, including `base_currency` and `timezone`;
`422 empty_patch` for `{}` or a blank `name`; `401 unauthorized`; `403 forbidden`.

## Limitations

Two fields are deliberately locked and stay locked: the base currency is chosen once by
`POST /api/setup` (its completion marker locks it even when the ledger is empty) and the
timezone is pinned from `APP_TIMEZONE` at the first boot. SnapToJSON settings are not fields here;
use [`PATCH /api/settings/snaptojson`](./PATCH_api_settings_snaptojson.md) or
[`DELETE /api/settings/snaptojson`](./DELETE_api_settings_snaptojson.md).

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant H as Settings handler
    UI->>H: PATCH /api/settings {name}
    H->>H: SetName(name)
    H-->>UI: 200 settingsResponse
    UI->>H: PATCH /api/settings {}
    H-->>UI: 422 empty_patch
    UI->>H: PATCH /api/settings {base_currency}
    H-->>UI: 400 invalid_json (unknown field)
```
