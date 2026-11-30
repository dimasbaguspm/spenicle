# GET /api/analytics/custom/{ref}

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Run a saved view: the same date filter as every analytics namespace, resolved through the
stored `namespace`. The response always echoes the saved query, so a client can render
the chart type it asked for without a second call.

## Upstream

Opening a pinned chart, a dashboard embedding a saved view.

## Downstream

`CustomQueryByRef` for the spec, then `MonthlyTotals` or `CategoryTotals` for the data.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `ref` | string | yes | path: the saved query |
| `from` | string | no | `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` (`:SS`, or full RFC3339), read in `APP_TIMEZONE`; defaults to 11 months back |
| `to` | string | no | `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` (`:SS`, or full RFC3339), read in `APP_TIMEZONE`; defaults to today *there* |

## Body

None.

## Response

**200** `{"query":{…same shape as POST…},"from":"…","to":"…","months":[…]}` for a
`months` view, or `…,"categories":[…]` for a `categories` view. Both lists carry
`omitempty`: a view whose window holds no rows omits the key entirely instead of sending
`[]`.

## Errors

`404 not_found` for an unknown ref; `422 invalid_request` for a malformed date.

## Limitations

Only the two namespaces exist, and `categories` views always ask for `expense` — an
income pie needs its own view once the namespace learns a parameter. No caching: every
call re-runs the query.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Analytics handler
    participant DB as SQLite
    C->>H: GET /api/analytics/custom/{ref}?from&to
    H->>DB: SELECT custom_queries WHERE ref = ?
    alt no row
        H-->>C: 404 not_found
    else row
        H->>DB: run MonthlyTotals or CategoryTotals for the window
        H-->>C: 200 {query, from, to, data}
    end
```
