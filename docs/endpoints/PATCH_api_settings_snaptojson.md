# PATCH /api/settings/snaptojson

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`.

## Purpose

Save or replace the SnapToJSON API key used for receipt reading. The endpoint is fixed to the server's vendor route, and the key is never echoed back.

## Upstream

The Save button on Manage → Receipt reading (`/manage/reading`).

## Downstream

`Module.Settings.SaveSnapToJSON` validates and seals the provider map under `settings.extraction` with `snaptojson` saved and active, and `Repository.Sqlite.SetSetting` appends one `setting` update audit row (`SettingChanged{key:"extraction"}`) without the value. The next request and worker pass resolve the new client through `config.Router`.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `api_key` | string | yes | 1–1024 characters after trimming; stored only inside the sealed row |

`{}` is `422 empty_patch`. An `api_key` that trims to empty or exceeds 1024 characters is refused. `endpoint` is an unknown field (`400 invalid_json`): the vendor route is fixed on the server.

## Response

**200**

```json
{"enabled":true}
```

Only `enabled` is returned. The key is never included, masked or otherwise.

## Errors

- `400 invalid_json` — malformed JSON or an unknown field such as `endpoint`.
- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `422 empty_patch` — no `api_key` was supplied.
- `422 invalid_request` — malformed types or an empty `api_key` string.
- `422 snaptojson_key_invalid` — the key is longer than 1024 characters or trims to empty.
- `500 internal_error` — the row could not be sealed or saved.

## Limitations

A patch cannot clear the key; call `DELETE /api/settings/snaptojson` to clear it. Captures already sent with an `extracting` status keep polling through the rail recorded on the capture, so switching the active provider does not misroute them.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Receipt reading screen
    participant H as SnapToJSON handler
    participant S as Settings module
    participant DB as SQLite
    UI->>H: PATCH /api/settings/snaptojson {api_key}
    H->>S: SaveSnapToJSON(key)
    S->>DB: seal provider map + SET settings.extraction + audit row
    S-->>H: saved config
    H-->>UI: 200 enabled (no key)
```
