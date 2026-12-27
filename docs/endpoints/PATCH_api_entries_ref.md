# PATCH /api/entries/{ref}

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Three decisions, one per request: **reverse** the entry, **reconcile** it (tick it off against the
statement, or take the tick back), or **edit** it. An edit carries any of `payee_ref`, `occurred_on`,
`note` and `postings` in one body, and the server decides which write it needs: postings that match
the entry's own are an **amend** (one `UPDATE`, one journal row, the same row), while postings that
move money are a **correction** (the original is reversed and a replacement is posted, so both rows
stay). Moving money is a reversal; moving the text is not. A tick moves neither: it is a state on the
row. Nothing is ever deleted.

## Upstream

Ledger screen ("I logged this twice", "this was Kopi Kenangan, not the supermarket",
"that coffee was 20 000, not 18 000").

## Downstream

`{"reverse": true}` → `Module.Ledger.Reverse` → `Repository.Sqlite.ReverseEntry`: read the
original, build and validate its full reversal before opening the write transaction
(an original containing the int64 floor is `422 invalid_postings` and writes nothing),
then negate every posting, insert the reversal with `reversal_of_ref`, `UPDATE …
reversed_at WHERE reversed_at IS NULL`, insert `audit_log` action `reverse`.

Reversing the reversal entry itself is the supported undo for a reversal pair: the reversal row
is stamped `reversed_at`, the original row has its `reversed_at` cleared (the original is live
again and counts in analytics), a compensating entry mirroring the reversal is inserted, and the
journal records the restore on the original (`entry_restored` payload under action `update`).
Reversing a reversal whose root is already live is `409 invalid_state`.

`{"reconciled": true|false}` → `Module.Ledger.Reconcile` →
`Repository.Sqlite.SetEntryReconciled`: `UPDATE entries SET reconciled_at`, one `audit_log` row with
action `reconcile` or `unreconcile` and `{"reconciled": true|false}` as the payload. Ticking a row that
belongs to a reversal pair is `409 invalid_state`: the pair nets to zero in the book and counts on
neither side of the reconciled figures, so its tick would name a statement that can never match it.
Unticking one is allowed, because a row can be reversed after it was reconciled and the stale tick
has to be removable.

`{"payee_ref": "…"}` → `Module.Ledger.UpdatePayee` → `Repository.Sqlite.UpdateEntryPayee`:
resolve the payee through `PayeeSource.PayeeByRef`, `UPDATE entries SET payee_ref`,
insert `audit_log` action `update` on `entries`, then reload the entry with its
postings.

`{"occurred_on"|"note"}` with no `postings` → `Module.Ledger.Amend` →
`Repository.Sqlite.AmendEntry`: `UPDATE entries SET occurred_on, note WHERE reversed_at IS NULL`,
and append one `audit_log` row, action `update`, with the before and after as
`entry_details`. Running balances are derived from postings on read, so the new day simply
reorders the next walk and nothing is marked dirty. The row keeps its ref, its postings and
its money: this is an edit, not a
reversal, and `reversed_at` stays null.

`{"postings": [...]}` → `Module.Ledger.Correct` → `Repository.Sqlite.ReplaceEntry` in one
transaction: stamp `reversed_at` on the original, insert the reversal, insert the replacement
(source `adjustment`, same currency and payee, the corrected date/note and the postings you sent,
rebuilt through the normal zero-sum and FX path), and append the `reverse` and `create` audit rows.
The replacement carries `reversal_of_ref` and the original carries `reversed_by_ref`, so the chain
is readable from either end.

The postings may be a split: one payment leg against several category lines. `samePostings` compares
the two sets by `account_ref` and amount, in any order, so a form that resequences the lines without
changing them is an amend rather than a correction.

## Path / query params

`ref` (32-hex ref, required).

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `reverse` | bool | one action | must be `true` |
| `reconciled` | bool | one action | `true` ticks off, `false` takes the tick back |
| `payee_ref` | ref | part of an edit | `""` clears the payee; an unknown ref is `404 not_found` |
| `occurred_on` | date | part of an edit | the corrected date |
| `note` | string | part of an edit | ≤ 2000; `""` clears it |
| `postings` | array | part of an edit | ≥ 2, sums to zero; a split is one payment leg against several category lines; omit to leave the money where it is |
| `reason` | string | no | why it was reversed, journaled on the `reverse` row (never a visible note) |

`reverse`, `reconciled` and an edit are mutually exclusive; the fields of one edit are not. An edit
that sends the entry's own postings back (same accounts, same native amounts, and no `fx_rate` the
entry does not already carry) is written in place, which is what makes a form that always submits its
postings safe. An explicit rate that differs is money moving, so it takes the correction.

Exactly one action per request. A body that sends none, or two, is refused:

| body | status | code | message |
| --- | --- | --- | --- |
| `{"reverse":true,"reason":"duplicate"}` | `200` | — | the reversal entry |
| `{"reconciled":true}` | `200` | — | the entry, now carrying `reconciled_at` |
| `{"payee_ref":"<32 hex>"}` | `200` | — | the same entry, now carrying `payee{ref,name}` |
| `{"payee_ref":"","note":"no merchant"}` | `200` | — | the same entry: an edit, in place |
| `{"note":"coffee and a bun"}` | `200` | — | the same entry, amended in place |
| `{"payee_ref":"<32 hex>","occurred_on":"2026-02-15","note":"moved","postings":[…]}` | `200` | — | a replacement entry with all four changes |
| `{"postings":[<the entry's own>]}` | `200` | — | the same entry: no money moved, so nothing is reversed |
| `{"reason":"nothing"}` | `422` | `invalid_request` | `send {"reverse": true}, {"reconciled": true} or the corrected payee_ref/occurred_on/note/postings` |
| `{"reverse":true,"note":"both"}` | `422` | `invalid_request` | `reverse, reconciled and an edit are separate actions` |
| `{"reverse":false}` | `422` | `unsupported_patch` | `only {"reverse": true} is supported today` |

## Response

`200` with the full entry: `ref`, `occurred_on`, `currency`, `source`, `note`, the
postings, `payee: {ref, name}` when the entry has one. `reverse` answers the reversal; a
correction answers the replacement (`source: "adjustment"`, a new `ref`); an amend answers the
entry it changed, same `ref`.

## Errors

`404 not_found` (unknown entry or unknown `payee_ref`); `409 invalid_state` (already
reversed, for both a second reverse and a correction; a reversal entry that is itself already
reversed or whose root is already live; an edit/correction on a row that *is* a reversal — change
the entry it mirrors, or reverse the reversal to undo the pair; or `{"reconciled": true}` on a row
of a reversal pair);
`422 invalid_request` (no action, more than one action, a `{ref}` or `payee_ref` that is not 32 hex);
`422 postings_not_balanced` when the posting set does not sum to zero, `422 invalid_postings`,
`422 unknown_currency`, `422 invalid_rate` from the ledger; `422 unsupported_patch` for
`{"reverse": false}`; `400 invalid_json`.

## Limitations

A correction is never an in-place edit: it writes a reversal pair, so the store keeps the history
and a date window holds both rows. Sending `postings` re-derives the base amounts with the rates you
send, so a foreign entry corrected without an `fx_rate` takes that day's resolved rate; an edit whose
postings match the entry's own keeps the stamped rates, because nothing is rebuilt. A correction on a
reversed entry is `409`, and re-posting or reversing the reversal entry (to undo the pair) is the
way forward. Reversing a reversal writes a compensating row and restores the original; the audit
journal keeps the whole chain. An in-place edit does not touch postings, so a foreign entry's base
amount never moves with it.

The mirror is the same transaction negated, so it carries the entry's own note: `corrected <ref>` in
a note column is machine text where a reader expects words, and the reason belongs in the journal,
where `GET /api/audit` answers it on the `reverse` row.

The pair moves the links with it, in the same transaction: the replacement inherits
`recurring_rule_ref`, a capture whose `resolved_entry_ref` named the original is repointed at the
replacement (with a `capture`/`update` journal row), and a tick the original carried is taken back
with an `unreconcile` row, because a statement that matched the old figure cannot match a new one.
The entry's `idempotency_key` stays on the original: it is what makes a replayed import commit a
no-op, and moving it would post that row twice.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Entries handler
    participant L as Ledger module
    participant DB as SQLite
    C->>H: PATCH /api/entries/{ref} {reverse|reconciled|payee_ref,occurred_on,note,postings}
    alt reverse
        H->>L: Reverse(ref, reason)
        L->>DB: BEGIN; UPDATE reversed_at WHERE NULL; INSERT reversal + audit; COMMIT
        H-->>C: 200 reversal
    else an edit whose postings match the entry's own
        H->>L: Amend(ref, occurred_on?, note?, payee_ref?)
        L->>DB: BEGIN; UPDATE entries SET occurred_on, note, payee_ref; INSERT audit; COMMIT
        H-->>C: 200 the same entry
    else reconciled
        H->>L: Reconcile(ref, reconciled)
        L->>DB: BEGIN; UPDATE reconciled_at; INSERT audit; COMMIT
        H-->>C: 200 entry
    else correction
        H->>L: Correct(ref, payee_ref?, occurred_on?, note?, postings?)
        L->>L: rebuild postings, CheckZeroSum
        L->>DB: BEGIN; UPDATE reversed_at; INSERT reversal; INSERT replacement + audit; COMMIT
        H-->>C: 200 replacement
    end
```
