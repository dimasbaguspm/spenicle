# GET /api/exports

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The export queue as a list: newest first, filtered by `status` and `format`, in the shared `{items, meta}` envelope under the key `exports`. This is how a screen shows "your export is being prepared" without polling one ref it already lost.

## Upstream

The export panel, and a script watching for a `ready` job while it does something else.

## Downstream

`Module.Exports.List` → `Repository.Sqlite.ListExports` with `status`, `format`, the shared ref cursor and `id DESC`. Counts and timestamps come from the row; the rendered bytes never do.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `status` | string | no | `queued`, `running`, `ready`, `failed` or `expired` |
| `format` | string | no | `json` or `csv` |
| `cursor` | ref | no | the `ref` of the last job on the previous page |
| `limit` | int | no | 1–200, default 50 |

## Body

None.

## Response

`200` with the shared envelope:

```json
{
  "exports": [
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
  ],
  "meta": {"limit": 50, "has_more": false}
}
```

`counts` is omitted until the job is rendered; `error_message` only when it failed. `from` and `to` echo the window the job was queued for, and are omitted for an unwindowed job. `next_cursor` in `meta` is the ref to send back when `has_more` is true.
`schema_version` is the value the job captured when it was queued: `MAX(schema_migrations)`,
the same source `/healthz` reads. A replay keeps the original value; a new job reads the
current one.

## Errors

- `422 invalid_request` — an unknown `status` or `format`, a `cursor` that is not a 32-hex ref, a `limit` out of range.
- `500 internal_error` — the read failed; the cause is logged, never sent.

## Limitations

- No `idempotency_key` filter and no window filter: the queue is short, the ref is the identifier the rest of the API speaks, and `from`/`to` on a row are what the job is, not what this list narrows by.
- A `ready` job keeps appearing here after its blob is swept, as `expired`; the row is the receipt, the download answers `410`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Exports handler
    participant M as exports module
    participant DB as SQLite
    C->>H: GET /api/exports?status=&format=&cursor=&limit=
    H->>H: bindQuery, clamp the limit
    H->>M: List(filter)
    M->>DB: SELECT exports WHERE … AND id < cursor ORDER BY id DESC LIMIT n+1
    DB-->>M: rows
    M-->>H: jobs
    H-->>C: 200 exports + meta
```
