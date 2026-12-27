# PATCH /api/payees/{ref}

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Rename a payee, point its defaults at different accounts, or archive it.

## Upstream

The payee edit sheet, "archive this payee" after a one-off merchant.

## Downstream

`PayeeByRef` (a join that turns the stored ids back into refs), then `UpdatePayee`:
one `UPDATE` of `name`, both default ids and `archived_at`.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `ref` | string | yes | the payee's dashless UUID |

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | no | ≤ 80 characters; leading and trailing whitespace is trimmed |
| `default_account_ref` | string | no | replaces the current default |
| `default_category_ref` | string | no | replaces the current category |
| `archived` | bool | no | `true` stamps `archived_at`, `false` clears it |
| `lat_e6`, `lng_e6` | int | no | moves the place; both or neither, `422` on half a pair |
| `clear_place` | bool | no | drops the place; sending it beside a point is `422`, because a request that says both is a client that disagrees with itself |
| `metadata` | object | no | arbitrary JSON object up to 16 KiB, preserved verbatim; `{}` or `null` clears it |

## Response

**200** the payee, same shape as `POST /api/payees`.

## Errors

`404 not_found` for an unknown payee; `409 in_use` when archiving a payee still referenced
by a recurring rule in `active`, `paused` or `suggested` state; `422 invalid_request` when the
body sends half a point or `clear_place` beside one; `422 invalid_request` when a new
`default_category_ref` names an `asset`/`liability` account; `422 unknown_reference` when a new
default points at an account nobody owns; `409 duplicate` when a rename lands on an existing
name.

## Limitations

No merge, no delete (archive instead), and no "rename everywhere" — historical entries
keep the payee ref they were posted with. Pause or end a recurring rule before archiving
the payee it uses; restore is always allowed.

The place is not exported: `GET /api/exports/{ref}/download` renders the ledger, and a payee's
coordinates are a working fact for the suggestion strip rather than a figure in the books. If an
export ever needs them, it is a new field with a manifest bump, not a silent addition.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Payees handler
    participant DB as SQLite
    C->>H: PATCH /api/payees/{ref} {name?, defaults?, archived?}
    H->>DB: SELECT payees JOIN accounts WHERE p.ref = ?
    alt no row
        H-->>C: 404 not_found
    else row
        H->>H: refuse archive when a live recurring rule uses the payee (409 in_use)
        H->>DB: UPDATE payees SET name, default refs, archived_at
        H-->>C: 200 payee
    end
```
