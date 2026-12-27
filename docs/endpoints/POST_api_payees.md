# POST /api/payees

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Create the "who" of a transaction — the merchant, the landlord, the coffee shop — with
optional defaults, so approving a capture can pre-fill the account and category.

## Upstream

The payee sheet, an agent turning "KOPI KENANGAN" from a capture into a reusable row.

## Downstream

`Repository.Sqlite.CreatePayee`: `payees` row with a fresh `ref`; the two default refs
are resolved to internal ids first, so an unknown ref fails before the insert.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | yes | ≤ 80 characters, unique; leading and trailing whitespace is trimmed |
| `default_account_ref` | string | no | the account money usually leaves from |
| `default_category_ref` | string | no | the account (`expense`/`income`) it lands in |
| `lat_e6`, `lng_e6` | int | no | where the payee is, in microdegrees, as a pair: a place is written by a person standing in it, and half a pair is `422` |
| `metadata` | object | no | arbitrary JSON object up to 16 KiB, preserved verbatim (the web app keeps `appearance` here) |

## Response

**201** `{"ref":"…","name":"Kopi Kenangan","default_category_ref":"…","lat_e6":-6175400,"lng_e6":106827200,"archived":false,"created_at":"…"}`

## Errors

`422 invalid_request` for a missing name, and for a `default_category_ref` that names an
`asset`/`liability` account (a category must be `expense` or `income`); `422 unknown_reference`
when a default points at an account nobody owns; `409 duplicate` when that `name` already
exists (`payees.name` is unique).

## Limitations

No editing of the defaults here (see `PATCH /api/payees/{ref}`), no merge of two
payees, and no autocomplete endpoint — the payee list ships inside `GET /api/meta`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Payees handler
    participant DB as SQLite
    C->>H: POST /api/payees {name, default_account_ref?, default_category_ref?, lat_e6?, lng_e6?}
    H->>DB: SELECT accounts WHERE ref IN (…)
    alt a ref is unknown
        H-->>C: 422 unknown_reference
    else all known
        H->>DB: INSERT payees (ref, name, default ids, created_at)
        H-->>C: 201 payee
    end
```
