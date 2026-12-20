# PATCH /api/budgets/{ref}

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying `budgets:write`; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Change a budget's monthly amount or archive it. A new amount writes a new version from the
current month, so completed months keep the amount they were measured against.

## Upstream

The edit form on `/manage/budgets/{ref}/edit` and the Archive button on the detail screen.

## Downstream

`Repository.Sqlite.BudgetByRef`, then either `Repository.Sqlite.ArchiveBudget` (one
`UPDATE` plus one `audit_log` row, action `update`) or `Repository.Sqlite.ReplaceBudget`
(archive the old row and insert the new one with its ref, plus an `update` and a `create`
audit row in one transaction).

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `ref` | string | yes | the budget version's 32 lowercase hex ref |

## Body

Send either `amount_minor` or `archived`, not both and not neither.

| field | type | required | notes |
| --- | --- | --- | --- |
| `amount_minor` | string | no | positive integer minor units; a new version starts on the current month's first day |
| `archived` | bool | no | `true` archives the live row; `false` is a no-op on a live row and refused on an archived one |

## Response

**200** the budget summary, same shape as a row of `GET /api/budgets`. An amount change
answers with the new version's `ref`; archiving keeps the original ref.

## Errors

`404 not_found` for an unknown ref; `409 invalid_state` when changing the amount of an
archived version or trying to restore one; `422 invalid_request` when both fields are sent,
neither is sent, or the amount is not positive.

## Limitations

An amount change is the only edit: category, starting month and currency are fixed. The new
version applies to the whole current calendar month. There is no rollover carry, no weekly
period and no delete; archive keeps the row and its history readable.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Budget handler
    participant M as budget module
    participant DB as SQLite
    C->>H: PATCH /api/budgets/{ref} {amount_minor | archived}
    H->>M: Patch(ref, input)
    M->>DB: SELECT budget JOIN account WHERE ref = ?
    alt archived: true
        M->>DB: UPDATE budgets SET archived_at + audit_log (update)
        M-->>H: archived summary
    else new amount
        M->>DB: BEGIN IMMEDIATE
        M->>DB: archive old version + audit_log (update)
        M->>DB: INSERT new version + audit_log (create) and COMMIT
        M-->>H: new summary with new ref
    end
    H-->>C: 200 budget
```
