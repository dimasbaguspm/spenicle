# POST /api/entries/reclassify

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Moves a batch of live entries to one expense or income category in one transaction. Only the
category legs (postings whose account kind is `expense` or `income`) change account; amounts,
currency, payment legs and dates stay exactly as they were, so every entry stays balanced.

## Upstream

The account detail batch bar: tick rows, pick a category and apply it once.

## Downstream

`Module.Ledger.Reclassify` resolves `category_ref` (expense/income, not archived), then
`Repository.Sqlite.ReclassifyEntries` opens one write transaction. Each distinct ref must exist and
must not belong to a reversal pair; its category postings are repointed at the target and one
`audit_log` row of action `update` carrying `{"category_ref":"<32 hex>"}` is written. The whole
batch is refused if any ref is unknown, reversed, or a reversal.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `refs` | ref[] | yes | 1–200 entry refs; duplicates are collapsed |
| `category_ref` | ref | yes | an existing, non-archived `expense` or `income` account |

## Response

`{"updated":2,"category_ref":"<32 hex>"}`

`updated` counts entries whose postings actually moved; an entry already posting to the target
category (or a transfer with no category leg) is left alone and not counted.

## Errors

`404 not_found` when an entry ref or the category names no row; `409 invalid_state` when any ref
belongs to a reversal pair (reversed or a reversal); `422 invalid_postings` when the target is not
an expense/income account; `422 archived` when the category is archived; `422 invalid_request`
for an empty list, more than 200 refs, or a ref that is not 32 lowercase hex.

## Limitations

All-or-nothing: one bad ref refuses the batch. It rewrites category account refs in place rather
than writing reversal pairs, so the entry's ref stays the same; it does not change amounts or split
lines into one line (each existing category leg is repointed to the target).

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Account batch bar
    participant H as Entries handler
    participant L as Ledger module
    participant DB as SQLite
    UI->>H: POST /api/entries/reclassify {refs, category_ref}
    H->>L: Reclassify(refs, category_ref)
    L->>DB: load category (kind, archived)
    L->>DB: BEGIN; check each entry; repoint category postings; audit update each; COMMIT
    DB-->>L: updated count
    L-->>H: count
    H-->>UI: 200 {updated, category_ref}
```
