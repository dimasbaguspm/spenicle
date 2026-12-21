# POST /api/captures

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Park something unconfirmed. Nothing reaches the ledger until it is approved. Accepts JSON
text or a multipart upload.

## Upstream

PWA share target, Shortcut, an agent dumping a receipt, the mailbox poller.

## Downstream

`Module.Captures.Create`: dedupe key `sha256(kind|idempotency_key|artifact_hash|raw_text)`, seal
the payload, store the artifact, insert the row, **then submit what the rail reads before it
answers** (`Module.Captures.SubmitNow`). What it reads is the document when there is one and the
sentence otherwise: a dictated line with no file goes up as `dictation.txt`, `text/plain`, so saying
it and snapping it are one path. The submission is a compare-and-swap — the row goes
`pending → extracting` only if it still carries no `job_ref` — so the request and the worker's sweep
can never send the same document twice.

The wait is the vendor's, up to the rail's own timeout, and it buys the draft in the `202`: the
screen that took the photo gets `status: "extracting"` plus a `job_ref`, or `status: "pending"` with
`draft_json` already written when the rail answered in one call. A vendor failure writes
`extraction_error` and leaves the row `pending`, so the next approve/reject sees what went wrong
instead of a capture that vanished.

The worker still sweeps, and that is what makes the submit safe to move: every 5 seconds it
submits any capture that carries a document **or a line of text**, no `job_ref` and no live claim — including one whose
holder died between the swap and the rail, once `ExtractionClaimStale` (10 minutes) has passed — and
every 20 seconds it polls the ones the rail accepted, each through the provider recorded on the
capture's `extraction_rail`. The catalog is SnapToJSON plus the OpenAI-compatible OpenAI,
OpenRouter and OpenCode Go presets; there is no fallback between them, so an instance without an
active saved provider in Manage → Receipt reading keeps every capture manual (both paths find
nothing to claim).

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

`202` when the row is new — `status` `pending`, or `extracting` with a `job_ref` when the rail
accepted the submit, and `draft_json` beside it when the rail answered in the same call — and `200`
on a dedupe replay of the same bytes. An instance with no rail always answers `pending` and no
draft.

## Errors

`422 unknown_capture_kind`; `400 invalid_json` (JSON that does not parse, contains an unknown
field or carries trailing data — the route uses the shared strict binder); `400 invalid_request`
(a multipart body without a `file` part or a body larger than the artifact cap plus envelope
room); `422 invalid_request` for a `raw_text` over its limit or a file above
`APP_ARTIFACT_MAX_BYTES`. Both transports are bounded: JSON by `APP_MAX_BODY_BYTES`, multipart
by the artifact ceiling (plus envelope room), not by the smaller JSON cap. Vendor failures are
recorded on its payload row as
`extraction_error`, not raised.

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
    participant V as Extraction provider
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
            Q->>V: submit what it reads (file or dictation.txt)
            V-->>Q: job_ref, or the report
            Q->>DB: UPDATE status/draft/job_ref
        end
        H-->>C: 202 capture
    end
```
