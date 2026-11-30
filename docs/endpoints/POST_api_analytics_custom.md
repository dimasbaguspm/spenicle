# POST /api/analytics/custom

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Save a named analytics view — the Grafana idea, without the dashboard engine: a
namespace plus the chart you want for it. Running it is a separate GET, so the browser
can bookmark a view and render the same shape every time.

## Upstream

"Save this chart", a template list, an agent pinning a monthly review.

## Downstream

`Repository.Sqlite.CreateCustomQuery`: one `custom_queries` row with a fresh `ref`.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | yes | ≤ 80 characters, unique |
| `namespace` | string | yes | `months` or `categories` |
| `chart` | string | yes | `bar`, `line` or `pie` |

## Response

**201** `{"ref":"…","name":"Spend per month","namespace":"months","chart":"bar","created_at":"…"}`

## Errors

`422 invalid_request` for an unknown namespace or chart, or a missing name.

## Limitations

The saved view stores *what* to ask, not the SQL: namespaces are fixed, so a new
grouping means a new namespace in the code. A duplicate name hits the unique index and
answers `409 duplicate`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Analytics handler
    participant DB as SQLite
    C->>H: POST /api/analytics/custom {name, namespace, chart}
    H->>H: validate namespace and chart tags
    H->>DB: INSERT custom_queries (ref, name, namespace, chart, …)
    H-->>C: 201 saved query
```
