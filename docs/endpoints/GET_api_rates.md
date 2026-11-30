# GET /api/rates

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The reference rate for one pair on the day asked for, or on the nearest earlier business
day the sheet has — never a future one. A pair the sheet does not carry is **crossed through EUR**,
so the answer agrees with `GET /api/rates/sheet` and a household that keeps IDR can price `IDR → USD`
without dividing by hand.

## Upstream

Ledger screens, agents pricing a foreign amount before posting it.

## Downstream

`Module.Rates.Rate` → the in-memory cache first, then `Repository.Sqlite.RateOnOrBefore`.
Nothing downstream.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `base` | string | yes | ISO 4217; the stored base is always `EUR` |
| `quote` | string | yes | ISO 4217 |
| `on` | string | no | `YYYY-MM-DD`; empty means today |

## Body

None.

## Response

`{"ref":"<32 hex>","base":"EUR","quote":"USD","on_date":"2026-11-20","rate":"1.0990","source":"ecb","fetched_at":"…"}`

`on_date` is the day the answer actually comes from. `source` is `ecb` when that is the day
requested and `cached` when the sheet had no row for it and the nearest earlier business day
was carried instead — a Saturday, a holiday, or a day after the last scrape. A pair the
sheet has never carried answers `404`.

## Errors

`404 not_found` when the sheet has no row for that day or any earlier day of that pair, with
`not found: no EUR/USD rate on or before <day>` when `on` was sent and
`not found: no EUR/USD rate today` when it was not; `422 unknown_currency` for a code this
build does not know; `422 invalid_request` for a malformed date.

## Limitations

A pair the sheet carries is answered as stored; a pair it does not carry is crossed from the two
EUR legs, and the answer is `404` only when one of those legs is missing before the day asked for.
A crossed answer carries `source: crossed` and no `ref`, because no row priced it. There is no
public write: the scrape happens at boot, so a long-running process serves the sheet it started
with, and a future day always misses by definition.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Handler
    participant R as Rates module
    participant DB as SQLite
    C->>H: GET /api/rates?base&quote&on
    H->>R: Rate(base, quote, on)
    R->>R: in-memory cache for the exact day
    alt cache miss
        R->>DB: SELECT … WHERE on_date <= ? ORDER BY on_date DESC LIMIT 1
    end
    alt nothing at or before the day
        R-->>H: found=false
        H-->>C: 404 not_found
    else exact day
        R-->>H: rate, source=ecb
        H-->>C: 200 rate
    else an earlier day
        R-->>H: rate, on_date=that day, source=cached
        H-->>C: 200 rate
    end
```
