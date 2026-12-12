# POST /api/entries

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Post one balanced entry. The only way money enters the ledger. An entry is one payment and any
number of category lines: a coffee is two postings, a shopping run that paid for groceries and
parking is three, and both are the same body.

## Splits

A split is one entry, not several: the lines share the day, the currency, the note and the
payee, and one payment leg carries their sum. A payment split across two accounts is also one
entry — two money legs against the categories — but two different merchants are two entries,
because an entry carries exactly one `payee_ref`.

## Upstream

Manual entry screen, agents, approvals from captures.

## Downstream

`Module.Ledger.Post`: idempotency lookup by `idempotency_key`, the payee resolution
(`PayeeSource.PayeeByRef`, unknown ref → `404 not_found`), base currency from settings,
rate resolution for a posting that carries no `fx_rate` (`RateSource.Rate`, the
`module/rates` service: the in-memory cache, then `fx_rates` for the exact day, then the
nearest **earlier** day, then a cross rate through EUR), per-posting FX conversion
(`big.Rat`, one rounding; a result outside `int64`, including the int64 floor, is refused),
base-sum balancing (a split-conversion rounding residual goes once to the largest
absolute posting), `entity.NewEntry` (`CheckZeroSum`, which rejects native imbalance and
unrepresentable amounts), then `Repository.Sqlite.InsertEntry`, which runs
`CheckZeroSum` once more **before** it opens the write transaction and only then writes
the entry, its postings and its `audit_log` row.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `idempotency_key` | string | no | ≤ 64 chars; omit it and the server mints `<tokenref>_<16 hex>` (prefix `root` for the instance password) and echoes it in the response; sending one back replays the stored entry |
| `postings[].account_ref` | ref | yes | 32 lowercase hex account ref |
| `occurred_on` | date | yes | any month, past or future |
| `payee_ref` | ref | no | the payee this entry is for; an unknown ref answers `404 not_found` |
| `note` | string | no | ≤ 2000 characters; longer is `422 invalid_request` |
| `currency` | string | yes | ISO 4217 of the postings |
| `source` | string | no | defaults to `manual` |
| `postings` | array | yes | ≥ 2, sums to zero; any number of category lines against the payment leg |
| `postings[].amount_minor` | string | yes | signed integer string |
| `postings[].fx_rate` | string | no | an explicit rate always wins; absent, a foreign posting takes the resolved rate and a base posting is `identity` |
| `postings[].fx_rate_date` | string | no | the day the caller used; a resolved posting is stamped with the day the sheet actually carried |

## Response

`201` with the posted entry (`200` when `idempotency_key` replays one already stored). The body carries the `idempotency_key` the entry was stored under — the minted one when the caller sent none — so a retry needs no client-side key. It
carries `ref`, `occurred_on`, `currency`, `source`, `note`, the postings — each with its
account's `{ref,name,kind}`, its `fx_rate` and its `fx_source` — and, when the entry has a
payee, `payee: {ref, name}`.

`fx_source` says where the rate came from: `identity` on a base-currency posting, `manual`
when the caller sent `fx_rate`, `ecb` when the sheet has that exact day, and `cached` for a
rate carried from the nearest earlier business day or derived as a cross rate.

## Errors

`422 postings_not_balanced`, `422 invalid_postings`, `422 unknown_currency`,
`422 invalid_rate` when a rate is missing or unparseable, `422 invalid_amount` when an amount
overflows the minor-unit range, `422 invalid_request` (bad date, amount or `payee_ref`),
`404 not_found` when `payee_ref` names no payee, `422 archived` when a posting names an archived
account or the payee itself is archived — archiving closes a row to new money and keeps everything it
already holds readable, `400 invalid_json`.

## Limitations

An explicit `fx_rate` always wins over the resolver. A foreign entry whose day, and every
earlier day, is missing from the sheet is `422 invalid_rate`: the ledger does not guess a
future rate, and with no sheet at all (no vendor configured) every foreign entry still
needs its own `fx_rate`. After posting, only the payee
(`PATCH /api/entries/{ref}`) can change; anything else is reverse plus re-post.

A split keeps one currency: every line of an entry is priced in the entry's `currency`, and a
line in another currency is a second entry. The register shows a split as one row carrying the
payment total and the first category (with `+N` when there are more), so the ledger still reads
one line per entry; opening that row lists the categories it covered and each one's share.



---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Entries handler
    participant L as Ledger module
    participant S as Settings module
    participant R as Rates module
    participant DB as SQLite
    C->>H: POST /api/entries {currency, postings, idempotency_key}
    H->>H: parse amounts (minor units as strings)
    H->>L: Post(input)
    opt idempotency_key present
        L->>DB: SELECT entry WHERE idempotency_key = ?
        alt replay
            L-->>H: stored entry, created=false
            H-->>C: 200 existing entry
        end
    end
    L->>S: BaseCurrency()
    opt posting has no fx_rate and the entry is foreign
        L->>R: Rate(native, base, occurred_on)
        R->>DB: cache, then fx_rates at or before the day
        alt no direct pair
            L->>R: Rate(EUR, base) and Rate(EUR, native)
            R-->>L: two legs, crossed as eurToBase / eurToNative
        end
        R-->>L: rate, day used, source (ecb | cached)
    end
    L->>L: convert each posting (big.Rat, one rounding)
    L->>L: CheckZeroSum(native, base)
    L->>DB: CheckZeroSum, then BEGIN; INSERT entry; INSERT postings; INSERT audit; COMMIT
    L-->>H: entry, created=true
    H-->>C: 201 entry
```
