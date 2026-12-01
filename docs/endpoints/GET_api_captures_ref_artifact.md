# GET /api/captures/{ref}/artifact

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Download the document behind a capture — the receipt, the statement, the screenshot —
byte for byte as it was uploaded, so a reviewer can read the source instead of trusting
the extracted draft.

## Upstream

The review screen and anything that keeps a local copy of a receipt.

## Downstream

`Repository.Sqlite.ArtifactByCaptureRef` for the metadata, then
`Filestore.Open` for the bytes: the file is read, authenticated (AES-256-GCM with the
plaintext sha256 as additional data), gunzipped when it was stored gzipped, and
streamed back. No vendor call, no extraction, no audit row.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `ref` | string | yes | the capture ref, 32 hex |

## Body

None.

## Response

The plaintext bytes with the content type recorded at upload (`Content-Type`), plus:

| header | value |
| --- | --- |
| `Content-Disposition` | `attachment; filename="<uploaded name>"` |
| `X-Content-Type-Options` | `nosniff` |
| `Cache-Control` | `private, no-store` |

Not JSON, so this is the one route where the error envelope is the only JSON it ever
writes.

## Errors

| status | code | when |
| --- | --- | --- |
| `404` | `not_found` | the capture has no `artifacts` row, or the ref names no capture, or the file is gone from disk |
| `410` | `gone` | `artifacts.deleted_at` is set: the worker reclaimed the file |
| `422` | `invalid_request` | the path `ref` is not 32 lowercase hex |

A `404` is an answer, never a "not yet". `Module.Captures.Create` writes the `artifacts`
row before it answers, so a capture that carries a document always has one by the time a
client holds its ref; a capture that carries no document — a dictation, something typed —
never grows one, and that is what most `404`s on this route are. The client asks only when
the capture says a document arrived, and treats the refusal as final rather than retrying.

## Limitations

One artifact per capture (`UNIQUE (capture_id)`) and no range requests: the whole
document is decrypted and streamed in one response. A rejected capture keeps its file
until the retention expires, after which this route answers `410 gone` — the row stays,
so the history of the capture is intact.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Captures handler
    participant DB as SQLite
    participant FS as Filestore
    C->>H: GET /api/captures/{ref}/artifact
    H->>DB: ArtifactByCaptureRef(ref)
    alt no row
        H-->>C: 404 not_found
    else deleted_at set
        H-->>C: 410 gone
    else live row
        H->>FS: Open(sha256)
        FS->>FS: verify SPN1 header, open GCM with the sha as AAD
        FS->>FS: gunzip when flags bit 0 is set
        FS-->>H: plaintext reader
        H-->>C: 200 bytes with the stored content type
    end
```
