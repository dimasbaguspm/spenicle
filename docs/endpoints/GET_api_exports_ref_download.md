# GET /api/exports/{ref}/download

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The rendered export, streamed from the artifact store as an attachment. The bytes are the job's: the worker rendered them once and stored them, so this route never reads the ledger. Downloading is what records a `downloaded` event.

## Upstream

A finished export in the panel, or a script called after it read `ready`.

## Downstream

`Module.Exports.Download` decides whether the job may be served (and appends the `downloaded` event), then `Filestore(export store).Open` decrypts the blob the worker stored under `file_hash`. Nothing is rendered here.

| job status | answer |
| --- | --- |
| `ready` | `200` with the bytes |
| `queued`, `running` | `409 export_not_ready` |
| `failed` | `409 export_failed` |
| `expired` | `410 gone` |
| unknown ref | `404 not_found` |

## Path / query params

| name | notes |
| --- | --- |
| `ref` | the job ref (32 lowercase hex) |

## Body

None.

## Response

`200` with `Content-Type: application/json` (`format = json`) or `application/zip` (`format = csv`), and:

```
Content-Disposition: attachment; filename="spenicle-<YYYY-MM-DD>.<json|zip>"
Content-Disposition: attachment; filename="spenicle-<from>_<to>.<json|zip>"
Cache-Control: private, no-store
```

The first form is an unwindowed job and the date is the day it finished; the second is a windowed job and the name carries its window, so `spenicle-2025-01-01_2025-12-31.json` is "just 2025". The JSON document:

```json
{
  "schema_version": 2,
  "exported_at": "2026-02-14T09:00:00Z",
  "base_currency": "IDR",
  "summary": {
    "accounts": [
      {"ref": "…", "name": "Cash", "kind": "asset", "currency": "IDR", "balance_minor": "-25000"}
    ],
    "months": [{"month": "2026-02", "spend_minor": "25000", "income_minor": "0"}],
    "categories": [{"account_ref": "…", "name": "Unsorted", "spend_minor": "25000"}],
    "counts": {"accounts": 2, "payees": 0, "entries": 1, "postings": 2, "captures": 0,
               "recurring": 0, "rates": 3, "custom_queries": 0, "categorization_rules": 0},
    "window": {"from": "2025-01-01", "to": "2025-12-31"}
  },
  "data": {
    "accounts": […], "payees": […], "entries": […], "captures": […],
    "recurring": […], "rates": […], "custom_queries": […], "categorization_rules": […]
  }
}
```

`data` is the canonical, re-importable half: money is a string of minor units, timestamps are RFC3339, dates are `YYYY-MM-DD`, every reference is a 32-hex ref, and no integer id or sealed value appears. `summary` is display sugar computed from the same rows: one balance per account (base currency), spend and income per month, spend per expense category, and the row count per table — it is not re-importable and never replaces `data`.
`exported_at` is a data watermark: the latest timestamp among the rows in this document (or
the zero time for an empty export), not the worker's clock. `started_at`/`finished_at` on the
job are the render times. The file's `schema_version` is read at render time from the same
`MAX(schema_migrations)` source `/healthz` uses. An unchanged ledger therefore renders
byte-identical bytes even if the worker runs later.

`summary.window` appears only when the job was queued with `from`/`to`, and repeats the window the document covers. A window narrows the entries: an entry whose `occurred_on` falls outside is excluded, its postings with it, and `summary.months`, `summary.categories`, the per-account balances and the `entries`/`postings` counts are computed from what is left. `accounts`, `payees`, `captures`, `recurring`, `rates`, `custom_queries` and `categorization_rules` are exported whole, so a year can still be read against the full account tree. A window that matches nothing is a valid document with empty `entries`, empty `months` and zero counts, never an error.

The `csv` job follows the same rule: `entries.csv` and `postings.csv` carry the window, `summary.json` carries the same `summary` object (window included), and the other sheets are whole.

The `csv` job is a zip, in this fixed order: `accounts.csv`, `payees.csv`, `entries.csv`, `postings.csv`, `captures.csv`, `rates.csv`, `recurring.csv`, `custom_queries.csv`, `categorization_rules.csv`, `summary.json` (the same `summary` object), `manifest.json` (`{"schema_version":…,"exported_at":"…","files":[{"name":"entries.csv","rows":42,"sha256":"<hex>"}]}`). Each sheet is a header row plus one row per record; `postings.csv` is the money sheet, one row per posting.

## Errors

- `403 forbidden` — a token missing `exports:read` or `entries:read`; the blob is not opened and no event is appended.
- `404 not_found` — the ref names no job.
- `409 export_not_ready` — the job is `queued` or `running`; wait for the worker.
- `409 export_failed` — rendering failed; `GET /api/exports/{ref}` carries the generic `error_message`.
- `410 gone` — the job is `expired`: its blob was swept after `ExportRetention` (720h by default).
- `422 invalid_request` — the ref is not 32 lowercase hex.
- `500 internal_error` — the blob is missing or does not authenticate; the row and the document disagree, and the cause is logged, never sent.

## Limitations

- The download is recorded before the first byte leaves: a client that disconnects mid-stream still leaves a `downloaded` event.
- One blob per job, never re-rendered. A ledger change after the job finished is not in the document; queue another export.
- Content-addressed blobs are shared: expiring a job removes the file only when no other `ready` export references the same hash.
- The bytes are encrypted under `APP_SECRET` exactly like capture artifacts: a changed secret makes every stored export unreadable, and the next boot does not notice.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Exports handler
    participant M as exports module
    participant F as artifact store
    participant DB as SQLite
    C->>H: GET /api/exports/{ref}/download
    H->>H: bindPath
    H->>M: Download(ref)
    M->>DB: SELECT exports WHERE ref = ?
    alt not ready, failed or expired
        M-->>H: ErrExportNotReady | ErrExportFailed | ErrExportExpired
        H-->>C: 409 or 410
    else ready
        M->>DB: INSERT export_events (downloaded)
        M-->>H: job
        H->>F: Open(file_hash)
        F-->>H: plaintext bytes
        H-->>C: 200 attachment
    end
```
