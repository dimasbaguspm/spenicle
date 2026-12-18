# GET /api/databases

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`; a request with no credential is `401 unauthorized`.

## Purpose

List every database in the instance and name the one active for this browser. `default` is the existing data tree; named databases live under `./data/databases/<name>`. Each named database has its own SQLite file, artifacts, exports, imports, icons, settings, ledger and worker loop, while the owner password and name are shared across all of them.

## Upstream

The `/manage/databases` screen.

## Downstream

`Manager.List` scans `./data/databases/*/spenicle.db` and prepends `default`; `Manager.Resolve` validates the `spenicle_db` cookie against the same list. No row is written and no journal row is appended.

## Path / query params

None.

## Body

None.

## Response

```json
{
  "active": "default",
  "databases": [
    { "name": "default", "active": true },
    { "name": "business", "active": false }
  ]
}
```

The active database comes from the HttpOnly `spenicle_db` cookie; a missing, malformed or removed database name falls back to `default`. `default` is always first and named databases follow alphabetically.

## Errors

`401 unauthorized`, `403 forbidden`, `500 internal_error`.

## Limitations

There is no delete or rename endpoint. Named database names are 2–32 lowercase letters or digits. The active database is one browser cookie, not a per-tab choice: switching affects other open tabs.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Browser
    participant H as Databases handler
    participant M as Manager
    participant FS as ./data
    UI->>H: GET /api/databases (cookie)
    H->>M: List()
    M->>FS: read databases/*/spenicle.db
    M-->>H: [default, named…]
    H->>M: active database from spenicle_db
    H-->>UI: 200 {active, databases}
```
