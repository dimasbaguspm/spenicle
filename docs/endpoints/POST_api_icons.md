# POST /api/icons

**Auth.** **The root credential only** - a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Store one small entity icon (PNG, WebP, SVG or GIF) in the instance's own local icon
store, either uploaded as a multipart file or fetched once from a public http(s) URL. The
returned `hash` is the SHA-256 content hash; the web app stores it inside an account's or
payee's free-form `metadata` (under `appearance.icon_hash`) and serves it through
`GET /api/icons/{hash}`. The browser never sends the image to a third party.

## Upstream

The appearance picker on an account, category or payee form, from a local file or the
third (`From URL`) tab.

## Downstream

`Repository.IconStore.Put` writes the bytes under `./data/icons/<hash[0:2]>/<hash>` after
the handler has checked the bytes, not the filename. A URL fetch goes through the outgoing
HTTP client (OTel transport, 10 s timeout, at most 3 redirects) and re-checks each hop.

## Path / query params

None.

## Body

Multipart form-data with either a `file` part or a `url` field. The bytes must be a PNG,
GIF, WebP or SVG image; the default ceiling is `256 KiB` (`DefaultIconMaxBytes` in the
config package). SVGs with scripts, event attributes, `foreignObject`/iframes or external
`href`/`src` references are refused.

A `url` must be a full `http` or `https` URL without embedded credentials, at most 2048
characters. The server dials only public addresses: loopback, private, link-local
(including cloud metadata), carrier-grade NAT, unspecified, multicast and reserved
ranges are refused after DNS resolution, and proxy environment variables are ignored.
The response must be `200` and within the same byte ceiling; the format is still decided
by the bytes, never by the response header or filename.

## Response

**201**

```json
{"hash":"a27a951e8428f333a866060ce700358c4d8e8d31c2931ec0c4a89756c0ef5ac0","content_type":"image/png","bytes":18669}
```

`hash` is 64 lowercase hex characters. The same bytes posted twice return the same hash.

## Errors

`422 invalid_request` for a missing or empty file/url, an invalid or non-public URL, a
failed fetch, unsupported bytes, a scripted/external SVG, or bytes over the ceiling.

## Limitations

Icons are content-addressed and never overwritten; unused files are not swept yet. No
dimension check or raster resizing happens on the server - the web picker prepares small
images before upload, and a URL is fetched once with no recurring sync. A fetched icon is
stored locally, so the source link is not kept and later changes at the source do not
update it.

## Sequence

```mermaid
sequenceDiagram
    participant UI
    participant H as Icons handler
    participant Remote as Public image host
    participant Store as Local icon store
    UI->>H: POST /api/icons (multipart file or url)
    alt file part
        H->>H: read <= limit
    else url field
        H->>Remote: GET public http(s) URL (<=3 redirects, public IP only)
        Remote-->>H: 200 bytes <= limit
    end
    H->>H: detect magic bytes, sanitize SVG checks
    H->>H: sha256(bytes) -> hash
    H->>Store: Put(hash, bytes)
    H-->>UI: 201 {hash, content_type, bytes}
```
