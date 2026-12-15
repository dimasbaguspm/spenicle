# GET /api/icons/{hash}

**Auth.** **The root credential only** - a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Read a previously uploaded entity icon by its content hash. The response is the original
bytes, with a detected image content type and immutable caching. SVGs are sandboxed with a
restrictive CSP.

## Upstream

`<img src="/api/icons/{hash}">` in lists, headers and pickers.

## Downstream

`Repository.IconStore.Open` reads `./data/icons/<hash[0:2]>/<hash>`; the handler re-detects the
content type from the bytes.

## Path / query params

| name | notes |
| --- | --- |
| `hash` | 64 lowercase hex SHA-256 of the uploaded bytes |

## Body

None.

## Response

**200** the icon bytes. `Content-Type` is one of `image/png`, `image/webp`, `image/gif` or
`image/svg+xml`; `Cache-Control: public, max-age=31536000, immutable`;
`X-Content-Type-Options: nosniff`. An SVG also carries
`Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`.

## Errors

`404 not_found` when no stored icon has that hash; `422 invalid_request` when the path is
not a 64-hex hash.

## Limitations

Icons are not encrypted: they are presentation, not evidence. A changed `APP_SECRET` does
not affect them.

## Sequence

```mermaid
sequenceDiagram
    participant Browser
    participant H as Icons handler
    participant Store as Local icon store
    Browser->>H: GET /api/icons/{hash}
    H->>Store: Open(hash)
    alt missing
        H-->>Browser: 404 not_found
    else found
        H->>H: detect content type, set safe headers
        H-->>Browser: 200 bytes
    end
```
