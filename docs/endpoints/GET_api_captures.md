# GET /api/captures

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The review queue: everything unconfirmed, newest first, so a review screen can
render top-down without sorting.

## Upstream

The review desk at `/manage/captures`, the dashboard's waiting-captures panel, and an agent
checking what is waiting.

## Downstream

`Module.Captures.List` → `Repository.Sqlite.ListCaptures`; each row's
`raw_text`, `draft_json` and `resolution_note` are unsealed before returning. Each row
also carries its provenance: `extraction_rail` (who read it), `extraction_error` (why it did not),
`extraction_model` (with
which model) and `job_ref` (the vendor's handle on that run).

## Path / query params

| name | type | default | notes |
| --- | --- | --- | --- |

| `status` | string | all | one status or a comma-separated list: `extracting`, `pending`, `duplicate`, `approved`, `rejected`, `failed` |
| `refs` | string | — | comma-separated capture refs |
| `cursor` | ref | — | captures after the one with that ref, in the order below |
| `limit` | int | 50 | ≤ 200, validated not clamped: over 200 is `422 invalid_request` |

Ordering: `received_at` newest first, `id` as the tie-break, whatever the status. A queue a person
works top-down is newest first, the same way the register reads, and the worker claims its own
rows by id so it never depends on this order.

## Body

None.

## Response

`{"captures":[{"ref":"<32 hex>","kind":"share","status":"pending","raw_text":"…","received_at":"…"}],"meta":{"limit":50,"has_more":false,"next_cursor":"<32 hex>"}}`

`meta` is the same block every list route answers: `limit` is the page size asked for
(`ClampLimit` only maps `≤ 0` to the default 50, it never trims an oversized value),
`has_more` is exact (the store fetches `limit + 1` rows, the handler trims) and
`next_cursor` is the `ref` of the last returned capture, omitted whenever there is no
next page (`has_more` false), not only on an empty page. The cursor is a ref, never an
integer id.

## Errors

`422 invalid_request` for an unknown `status` member, a `refs` entry or `cursor` that is not
a 32-hex ref, or a `limit` over 200.

## Limitations

No `group_label` filter yet; no unread counts; a payload sealed with a
previous `APP_SECRET` cannot be opened, so those fields come back empty rather than
failing the listing.



---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Review screen
    participant H as Captures handler
    participant C as Captures module
    participant DB as SQLite
    UI->>H: GET /api/captures?status&refs&cursor&limit
    H->>H: bind and validate the params, build the filter
    H->>C: List(filter)
    C->>DB: SELECT captures WHERE … ORDER BY status rank, received_at LIMIT ? (limit + 1)
    loop each row
        C->>C: sealer.Open(raw_text, draft_json, resolution_note)
    end
    C-->>H: captures
    H->>H: trim to limit, meta{limit, has_more, next_cursor}
    H-->>UI: 200 captures, meta
```
