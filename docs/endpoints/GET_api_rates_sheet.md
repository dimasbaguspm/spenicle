# GET /api/rates/sheet

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Every pair one stored sheet carries, as one list, **read in the instance's own base currency**: a
row is `base` against one `quote`, and the published EUR leg is only how the number is derived
(`quote per EUR ÷ base per EUR`), never what a client sees. The base itself is not a row, because
1 base against 1 base is not a price.

A day the sheet skipped answers with the nearest earlier day that has one, and the response names
that day, so a screen can say which sheet it is reading instead of implying the day asked for. The
days a sheet exists for come back with it, so a day filter can offer them instead of asking a reader
to guess.

## Upstream

`/manage/rates` in the SPA: the screen lists the sheet of the day picked, and today is the
day it starts on.

## Downstream

`Module.Rates.Sheet` → `Repository.Sqlite.SheetOn` (the rows of `MAX(on_date)` at or before
the day asked for) and `Repository.Sqlite.RateDays` (the 30 newest days a sheet exists for). Every
row is divided through `math/big.Rat` to 12 decimal places, half away from zero, so
`IDR → USD` on a 16 000.50 / 1.0990 sheet is `0.000068685917`.
Nothing downstream, and no upstream call: this route never scrapes, it reads what the boot
scrape stored.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `on` | string | no | `YYYY-MM-DD`; empty means today in `APP_TIMEZONE` |

## Body

None.

## Response

```json
{
  "on_date": "2026-11-20",
  "rates": [
    {
      "ref": "<32 hex>",
      "base": "IDR",
      "quote": "USD",
      "on_date": "2026-11-20",
      "rate": "0.000068685917",
      "source": "crossed",
      "fetched_at": "2026-11-20T15:30:00Z"
    }
  ],
  "days": ["2026-11-20", "2026-11-19"]
}
```

`source` is `crossed` for every row this route derives; `base` is the instance's base currency and
is the same on every row. `on_date` is the sheet the rows came from, and it is **empty** when
nothing is stored at or before the day asked for; `rates` and `days` are then empty arrays, never
`null`. Each row
repeats its own `on_date`, so a row stays meaningful outside the envelope. `days` is the
newest 30 sheet days, newest first.

## Errors

`422 invalid_request` for a malformed date. There is no `404`: a listing that answers nothing
is `200` with an empty `rates`, which is a different fact from a pair the sheet never carried.

## Limitations

The set of quotes is what the sheet carries: a currency the ECB never publishes is absent, and
`POST /api/setup` will not accept it as the base currency.
No pagination: a sheet is around 30 rows, and the day filter is how a reader narrows it. No
public write: the scrape happens at boot, so a long-running process serves the sheet it
started with.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Handler
    participant R as Rates module
    participant DB as SQLite
    C->>H: GET /api/rates/sheet?on
    H->>R: Sheet(on)
    R->>DB: SELECT … WHERE on_date = MAX(on_date) <= on
    R->>DB: SELECT DISTINCT on_date … LIMIT 30
    alt nothing at or before the day
        DB-->>R: no rows
        R-->>H: sheet, on_date zero
        H-->>C: 200 {"on_date": "", "rates": [], "days": [...]}
    else a stored sheet
        DB-->>R: rows of that day
        R-->>H: sheet, on_date = that day
        H-->>C: 200 {"on_date": "…", "rates": [...], "days": [...]}
    end
```
