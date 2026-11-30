# GET /api/exports/{ref}

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

One export job by ref: its status, its format, the window it covers, the counts of what it rendered and the moment it expires. The job is the promise `POST /api/exports` made, and this is the route a client watches until it reads `ready`.

## Upstream

The export panel after `POST /api/exports`, and a polling script.

## Downstream

`Module.Exports.Get` → `Repository.Sqlite.ExportByRef`. Nothing is rendered and nothing is opened: the blob is metadata here, `GET /api/exports/{ref}/download` streams it.

## Path / query params

| name | notes |
| --- | --- |
| `ref` | the job ref (32 lowercase hex) |

## Body

None.

## Response

`200`:

```json
{
  "ref": "3f2a…",
  "idempotency_key": "laptop-2026-02-14",
  "status": "ready",
  "format": "json",
  "from": "2025-01-01",
  "to": "2025-12-31",
  "schema_version": 2,
  "counts": {"accounts": 3, "entries": 42, "postings": 84},
  "bytes": 1908,
  "created_at": "2026-02-14T09:00:00Z",
  "started_at": "2026-02-14T10:00:00Z",
  "finished_at": "2026-02-14T10:00:01Z",
  "expires_at": "2026-02-15T10:00:01Z"
}
```

The status is one of `queued`, `running`, `ready`, `failed` or `expired`. `counts` is omitted until the job finished, `error_message` only when it failed, and the three timestamps as they happen. `from` and `to` echo the window the job renders and are omitted for an unwindowed job; they are part of the job's identity, so a `idempotency_key` cannot be replayed with another window.
`schema_version` was captured when the job was queued, from the same `MAX(schema_migrations)`
source `/healthz` reads. The rendered file records its own schema version at render time;
the two differ only if a migration lands between queue and claim.

## Errors

- `404 not_found` — the ref names no job.
- `422 invalid_request` — the ref is not 32 lowercase hex.
- `500 internal_error` — the read failed; the cause is logged, never sent.

## Limitations

- The row is the receipt, not the document: a job whose blob the sweep dropped still answers `200` with `status = expired`.
- No ETag and no `If-None-Match`: polling is cheap, and the status is the only thing that changes.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Exports handler
    participant M as exports module
    participant DB as SQLite
    C->>H: GET /api/exports/{ref}
    H->>H: bindPath
    H->>M: Get(ref)
    M->>DB: SELECT exports WHERE ref = ?
    alt no row
        M-->>H: found = false
        H-->>C: 404 not_found
    else found
        M-->>H: job
        H-->>C: 200 job
    end
```
