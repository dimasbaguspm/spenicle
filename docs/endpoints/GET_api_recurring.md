# GET /api/recurring

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

List the recurring rules: what repeats, how often and when it is next due, soonest first, so a screen can show the schedule and an agent can see which rules are still running.

## Upstream

Recurring screen, and an agent checking what is already planned before proposing a rule.

## Downstream

`Repository.Sqlite.ListRecurring` (one query: `recurring_rules` joined to `payees` for the payee ref and to `accounts` twice for the account and category refs, ordered by `next_due_on, id`).

## Path / query params

| name | type | default | notes |
| --- | --- | --- | --- |
| `state` | string | all | `suggested`, `active`, `paused`, `ended` |
| `cadence` | string | all | `daily`, `weekly`, `monthly`, `yearly` |
| `query` | string | — | case-insensitive prefix of the payee name |
| `refs` | string | — | comma-separated rule refs |
| `cursor` | ref | — | rules after the one with that ref, in `next_due_on` order |
| `limit` | int | 50 | max 200 — a larger value is `422 invalid_request`, never clamped |

The shared binder validates every other list parameter too, even the ones this route does not filter on: `kind`, `status`, `source`, `from` and `archived` must parse, and `currency` must be one this build knows.

## Body

None.

## Response

`{"recurring":[{"ref":"<32 hex>","payee_ref":"<32 hex>","account_ref":"<32 hex>","category_ref":"<32 hex>","amount_minor":"25000","currency":"IDR","cadence":"monthly","interval_n":1,"day_of_month":20,"business_day_shift":"none","next_due_on":"2026-12-20","occurrences":0,"occurrences_done":0,"origin":"user","state":"active","created_at":"<iso 8601>"}],"meta":{"limit":50,"has_more":false,"next_cursor":"<32 hex>"}}`

`amount_minor` is a string of minor units; `occurrences` is the count the plan was given (`0` means forever, `occurrences_done` is how many it has already queued), `total_minor` is present only on a split plan; `category_ref` and `ends_on` are omitted when unset. `meta` is the block every list route answers: `limit` is the clamped page size, `has_more` is exact (the store fetches `limit + 1` rows and the handler trims the extra one) and `next_cursor` is the `ref` of the last returned rule, omitted whenever there is no next page (`has_more` false), including a short non-empty page. Send it back as `cursor` for the next page: the cursor is always a ref, never an integer id.

## Errors

`422 invalid_request` for an unknown `state`, `cadence` or `kind`, a `from` that is not a date, an `archived` that is not `true`/`false`, a `refs` entry or `cursor` that is not a 32-hex ref, or a `limit` over 200; `422 unknown_currency` for a `currency` this build does not know.

## Limitations

Rules are read-only here: steering one (pausing, ending, moving the due date) is
`PATCH /api/recurring/{ref}`. The worker turns a due rule into a queued `captures` row;
it never posts an entry. Detection and suggested-rule promotion are **planned, not shipped**.
`query` matches the payee name only, as a case-insensitive prefix.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Recurring screen
    participant H as Recurring handler
    participant Store as SQLite
    UI->>H: GET /api/recurring?state&cadence&query&refs&cursor&limit
    H->>H: bind and validate the params, build the filter
    H->>Store: ListRecurring(filter)
    Store->>Store: recurring_rules JOIN payees, accounts (twice)
    Store-->>H: rows ordered by next_due_on, id (limit + 1)
    H->>H: trim to limit, meta{limit, has_more, next_cursor}
    H-->>UI: 200 {recurring:[{ref,payee_ref,…}], meta}
```
