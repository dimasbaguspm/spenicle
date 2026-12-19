# POST /api/databases

**Auth.** **The root credential only** — a session cookie or none. `Authorization: Bearer <token>` is `403 forbidden`; no credential is `401 unauthorized`.

## Purpose

Create a fresh named database as an independent data tree in the same instance. It inherits the shared owner credentials and the instance timezone, takes the base currency chosen in the request, seeds the default accounts, and starts its own worker loop within 15 seconds. The current browser database does not change.

## Upstream

The Create a database form on `/manage/databases`.

## Downstream

`Module.Auth.Authenticate` verifies the owner password first (403 `invalid_password` on mismatch, with no directory created); then `Manager.Create` validates the slug, creates `./data/databases/<name>/`, opens and migrates its SQLite file, writes sealed settings plus the setup-completed marker, runs `EnsureBaseline`, creates its artifact/export/import/icon stores, generates its own VAPID key, copies the owner row from `default`, and records a system-start journal row. The audit journal and settings rows are in the new database.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | yes | 2–32 ASCII letters or digits; normalized to lowercase; `default` already exists |
| `base_currency` | string | yes | ISO 4217 code; becomes this database's locked base currency |
| `password` | string | yes | 1–200 characters; the current owner password, checked before anything is created |

```json
{ "name": "business", "base_currency": "EUR", "password": "your-owner-password" }
```

The password confirmation was added after the route shipped in v1.15.0: older `{name, base_currency}` callers now get `422 invalid_request` until they include `password`. Use the instance/root password (shared across databases), never an API token; `403 invalid_password` leaves the current session alive.

## Response

`201 Created`, the same body as `GET /api/databases` after the new directory appears:

```json
{
  "active": "default",
  "databases": [
    { "name": "default", "active": true },
    { "name": "business", "active": false }
  ]
}
```

## Errors

`400 invalid_json`; `401 unauthorized`; `403 forbidden` (not root); `403 invalid_password` (wrong confirmation password, no database created); `409 database_exists`; `422 invalid_request` (bad name or currency); `429 rate_limited` with `Retry-After` after repeated wrong confirmation passwords (same limiter as sign-in: 5 per IP / 15 global per minute); `500 internal_error`.

## Limitations

The new database starts with the default seed accounts and the same owner name/password; it has no accounts, entries, captures or Google settings copied from another database. Deletion and renaming are not supported. Its worker and rates warm-up happen in the owning processes asynchronously after creation.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Browser
    participant H as Databases handler
    participant M as Manager
    participant DB as New SQLite
    participant FS as ./data/databases/name
    UI->>H: POST /api/databases {name, base_currency, password}
    H->>H: Auth.Authenticate(password) or 403 invalid_password
    H->>M: Create(...)
    M->>FS: create database dir
    M->>DB: Open + Migrate + Initialize settings + EnsureBaseline
    M->>DB: copy owner row from default
    DB-->>M: system start journal row
    M-->>H: ok
    H-->>UI: 201 {active, databases}
```
