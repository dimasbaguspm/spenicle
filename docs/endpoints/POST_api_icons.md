# POST /api/icons

**Auth.** **The root credential only** - a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Upload one small entity icon (PNG, WebP, SVG or GIF) to the instance's own local icon
store. The returned `hash` is the SHA-256 content hash; the web app stores it inside an
account's or payee's free-form `metadata` (under `appearance.icon_hash`) and serves it
through `GET /api/icons/{hash}`. Nothing is sent to a third party.

## Upstream

The appearance picker on an account, category or payee form.

## Downstream

`Repository.IconStore.Put` writes the bytes under `./data/icons/<hash[0:2]>/<hash>` after
the handler has checked the bytes, not the filename.

## Path / query params

None.

## Body

Multipart form-data with one `file` part. The bytes must be a PNG, GIF, WebP or SVG image;
the default ceiling is `256 KiB` (`DefaultIconMaxBytes` in the config package). SVGs with
scripts, event attributes, `foreignObject`/iframes or external `href`/`src` references are
refused.

## Response

**201**

```json
{"hash":"a27a951e8428f333a866060ce700358c4d8e8d31c2931ec0c4a89756c0ef5ac0","content_type":"image/png","bytes":18669}
```

`hash` is 64 lowercase hex characters. The same bytes posted twice return the same hash.

## Errors

`422 invalid_request` for a missing or empty file, unsupported bytes, a scripted/external
SVG, or a file over the ceiling.

## Limitations

Icons are content-addressed and never overwritten; unused files are not swept yet. No
dimension check or raster resizing happens on the server - the web picker prepares small
images before upload.

## Sequence

```mermaid
sequenceDiagram
    participant UI
    participant H as Icons handler
    participant Store as Local icon store
    UI->>H: POST /api/icons (multipart file)
    H->>H: read <= limit, detect magic bytes, sanitize SVG checks
    H->>H: sha256(bytes) -> hash
    H->>Store: Put(hash, bytes)
    H-->>UI: 201 {hash, content_type, bytes}
```
