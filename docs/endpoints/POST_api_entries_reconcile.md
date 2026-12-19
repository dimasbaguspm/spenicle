# POST /api/entries/reconcile

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Ticks a batch of entries off against the statement in one transaction, or takes the ticks back. It
is the batch form of `PATCH /api/entries/{ref}` with `{"reconciled": …}`: the same state, the same
journal, one round trip. Reconciling an entry that is already reconciled is accepted and changes
nothing, so a batch can be replayed without doubling its journal. A row that belongs to a reversal
pair is refused (`409 invalid_state`): the pair nets to zero in the book and counts on neither side
of the reconciled figures, so a tick on it would be a state no statement can ever match.

## Upstream

The account page: rows are ticked, then **Reconcile** or **Unreconcile** is chosen once for the
selection, and the dialog names the account balance the batch leaves untouched.

## Downstream

`Module.Ledger.ReconcileMany` → `Repository.Sqlite.ReconcileEntries`: one write transaction, one
`SELECT` and one `UPDATE` per ref whose state differs, and one `audit_log` row per change
(`reconcile` / `unreconcile`) carrying `{"reconciled": true|false}`. The only write is
`entries.reconciled_at` plus the journal row - balances are derived from postings on read,
so nothing is cached or marked dirty: reconciliation is bookkeeping about the statement, not
about the money.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `refs` | string[] | yes | 1–200 entry refs |
| `reconciled` | bool | yes | `true` ticks off, `false` takes the tick back |

## Response

`{"updated":2,"reconciled":true}`

`updated` counts the rows whose state actually moved: a batch of five where three were already
reconciled answers `2`.

## Errors

`404 not_found` when any ref names no entry, and the whole batch is refused: a partial batch would
leave a reviewer unsure what happened. `409 invalid_state` when a ref belongs to a reversal pair and
`reconciled` is `true`; unticking one is always allowed, because a row can carry a tick from before
it was reversed and that tick has to be removable. `422 invalid_request` for an empty list, more
than 200 refs, or a ref that is not 32 lowercase hex.

## Limitations

No per-ref result list: the batch is all-or-nothing, and the count is the answer. No undo beyond
sending the opposite `reconciled` value.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant U as Account page
    participant H as Reconcile handler
    participant L as Ledger module
    participant DB as SQLite
    U->>H: POST /api/entries/reconcile {refs, reconciled}
    H->>L: ReconcileMany(refs, reconciled)
    L->>DB: BEGIN, SELECT id/reconciled_at/reversed_at/reversal_of_ref per ref
    alt a ref is unknown
        DB-->>L: no row
        L-->>H: not_found
        H-->>U: 404, nothing written
    else a ref is half of a reversal pair
        L-->>H: invalid_state
        H-->>U: 409, nothing written
    else every ref exists
        L->>DB: UPDATE the ones that differ, INSERT audit_log each
        L->>DB: COMMIT
        H-->>U: 200 {updated}
    end
```
