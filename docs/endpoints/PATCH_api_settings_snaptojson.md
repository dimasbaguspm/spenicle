# PATCH /api/settings/snaptojson

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`.

## Purpose

Save or replace the SnapToJSON API key and schema_id used for receipt reading. The endpoint is fixed to the server's vendor route, and the key is never echoed back.

## Upstream

The Save button on Manage → Receipt reading (`/manage/reading`).

## Downstream

`Module.Settings.SaveSnapToJSON` validates and seals the provider map under `settings.extraction` with `snaptojson` saved and active, and `Repository.Sqlite.SetSetting` appends one `setting` update audit row (`SettingChanged{key:"extraction"}`) without the value. The next request and worker pass resolve the new client through `config.Router`.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `api_key` | string | yes | 1-1024 characters after trimming; stored only inside the sealed row |
| `schema_id` | string | yes | 1-64 characters after trimming, the schema version ref the partner route runs with; stored with the key |

`{}` is `422 empty_patch`. A missing, whitespace-only or longer-than-64-character `schema_id` is `422 snaptojson_schema_invalid`. An `api_key` that trims to empty or exceeds 1024 characters is `422 snaptojson_key_invalid`; an empty `api_key` string fails field validation with `422 invalid_request`. `endpoint` is an unknown field (`400 invalid_json`): the vendor route is fixed on the server.

## Response

**200**

```json
{"enabled":true,"schema_id":"0123456789abcdef0123456789abcdef"}
```

`enabled` and `schema_id` are returned. The key is never included, masked or otherwise.

## Errors

- `400 invalid_json` — malformed JSON or an unknown field such as `endpoint`.
- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `422 empty_patch` - no `api_key` or `schema_id` was supplied.
- `422 invalid_request` - malformed types, an empty `api_key` string or an empty `schema_id` string.
- `422 snaptojson_key_invalid` - the key is longer than 1024 characters or trims to empty.
- `422 snaptojson_schema_invalid` - `schema_id` is missing, trims to empty or exceeds 64 characters.
- `500 internal_error` — the row could not be sealed or saved.

## Limitations

A patch writes both values and cannot clear either; call `DELETE /api/settings/snaptojson` to clear both. Captures already sent with an `extracting` status keep polling through the rail recorded on the capture, so switching the active provider does not misroute them.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Receipt reading screen
    participant H as SnapToJSON handler
    participant S as Settings module
    participant DB as SQLite
    UI->>H: PATCH /api/settings/snaptojson {api_key, schema_id}
    H->>S: SaveSnapToJSON(key, schema_id)
    S->>DB: seal provider map + SET settings.extraction + audit row
    S-->>H: saved config
    H-->>UI: 200 enabled + schema_id (no key)
```
