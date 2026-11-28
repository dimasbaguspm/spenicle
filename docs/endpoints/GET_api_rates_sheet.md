# GET /api/rates/sheet

**Auth.** `Authorization: Bearer <credential>`: the instance password, or a token carrying this route's scope. Open mode passes everything through; with a password set, a missing or wrong credential is `401 unauthorized`, and a token without the scope is `403 forbidden`.

## Purpose

Every pair one stored sheet carries, as one list. A day the sheet skipped answers with the
nearest earlier day that has one, and the response names that day, so a screen can say which
sheet it is reading instead of implying the day asked for. The days a sheet exists for come
back with it, so a day filter can offer them instead of asking a reader to guess.

## Upstream

`/manage/rates` in the SPA: the screen lists the sheet of the day picked, and today is the
day it starts on.

## Downstream

`Module.Rates.Sheet` → `Repository.Sqlite.SheetOn` (the rows of `MAX(on_date)` at or before
the day asked for) and `Repository.Sqlite.RateDays` (the 30 newest days a sheet exists for).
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
      "base": "EUR",
      "quote": "USD",
      "on_date": "2026-11-20",
      "rate": "1.1598",
      "source": "ecb",
      "fetched_at": "2026-11-20T15:30:00Z"
    }
  ],
  "days": ["2026-11-20", "2026-11-19"]
}
```

`on_date` is the sheet the rows came from, and it is **empty** when nothing is stored at or
before the day asked for; `rates` and `days` are then empty arrays, never `null`. Each row
repeats its own `on_date`, so a row stays meaningful outside the envelope. `days` is the
newest 30 sheet days, newest first.

## Errors

`422 invalid_request` for a malformed date. There is no `404`: a listing that answers nothing
is `200` with an empty `rates`, which is a different fact from a pair the sheet never carried.

## Limitations

No cross rates: the rows are the pairs as stored, so a pair that was never scraped is absent.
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
