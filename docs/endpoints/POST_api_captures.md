# POST /api/captures

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Park something unconfirmed. Nothing reaches the ledger until it is approved. Accepts JSON
text or a multipart upload.

## Upstream

PWA share target, Shortcut, an agent dumping a receipt, the mailbox poller.

## Downstream

`Module.Captures.Create`: dedupe key `sha256(kind|idempotency_key|artifact_hash|raw_text)`, seal
the payload, store the artifact, insert the row and answer `201`. The rail is **not** called on this
request: a vendor that takes fifteen seconds must not hold a person at their camera, so the answer
comes back with `status: "pending"` and the worker does the reading.

Every 5 seconds the worker submits any capture that carries an artifact and no `job_ref`; every 20
seconds it polls the ones the rail accepted and writes the draft, `extraction_rail`,
`extraction_model` or `extraction_error` when the answer lands. Submit is the faster cadence because
that wait is a person watching the queue; a poll costs the vendor's rate limit. Both are separate
from the hourly run, so a queued photo is read within seconds instead of waiting for the next
housekeeping tick. SnapToJSON is the only rail; OpenAI is not a fallback, so an instance without the key
keeps every capture manual (and the worker's pass finds nothing to claim).

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `idempotency_key` | string | no | ≤ 64, part of the dedupe key |
| `kind` | string | yes | `share`, `image`, `email`, `statement`, `recurring`, `manual` |
| `raw_text` | string | no | ≤ 8000, sealed before storage |
| `group_label` | string | no | groups a statement upload |
| `file` | multipart part | no | one file, up to `APP_ARTIFACT_MAX_BYTES` (10 MiB by default, published as `artifact_max_bytes` on `/api/bootstrap`). Extraction reads at most 10 MiB whatever the setting is, because that is the vendor's own ceiling |

## Response

`202` when the row is new — `status` `pending`, or `extracting` with a `job_ref` when the
rail accepted the submit — and `200` on a dedupe replay of the same bytes.

## Errors

`422 unknown_capture_kind`; `400 invalid_request` (a body that does not parse — this
route decodes with a plain decoder, so an unknown field is ignored rather than refused —
or a multipart body without a `file` part, which is refused before validation runs);
`422 invalid_request` for a `raw_text` over its limit.
Vendor failures are recorded on its payload row as `extraction_error`, not raised.

## Limitations

No PDF parsing (the vendor reads images and email text); the completeness gate is not
implemented. One artifact per capture, and retry needs a `job_ref`, so a capture that was
never submitted answers `409 invalid_state`.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Captures handler
    participant Q as Captures module
    participant F as Filestore
    participant V as SnapToJSON
    participant DB as SQLite
    C->>H: POST /api/captures {kind, raw_text} or multipart file
    H->>Q: Create(input)
    Q->>DB: SELECT capture WHERE dedupe_key = ?
    alt known
        Q-->>H: stored capture
        H-->>C: 200 capture
    else new
        Q->>Q: seal raw_text
        Q->>DB: INSERT capture (pending)
        opt artifact present
            Q->>F: Put(bytes), INSERT artifacts row
            Q->>V: submit artifact (file or capture.txt)
            V-->>Q: job_ref, or the report
            Q->>DB: UPDATE status/draft/job_ref
        end
        H-->>C: 202 capture
    end
```
