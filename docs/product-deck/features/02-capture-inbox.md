# F2 — Capture now, decide later

**Status** partial (capture and approval live; receipt reading is configured in Manage → Receipt reading; the OpenAI adapter is wired nowhere in production; malformed POST JSON is `400 invalid_request`; retry and unbalanced approval are covered by UAT) · **Client** share sheet, paste box, camera upload, review queue, receipt viewer, mail intake panel, Receipt reading settings
**Routes** `POST /api/captures` · `GET /api/captures` · `PATCH /api/captures/{ref}` · `GET /api/captures/{ref}/artifact` · `GET /api/intake` · `PATCH /api/intake` · `POST /api/intake/run` · `GET /api/intake/messages` · `GET /api/intake/messages/{ref}` · `POST /api/intake/messages/{ref}/refresh`

## 1. The job the user has

"I am at the till with one hand free. Photograph the receipt now, sort it tonight." And
tonight: "show me everything I have not filed yet, let me fix what the machine misread,
and file it — or throw it away with a reason."

The invariant behind the whole feature: **a capture never writes a ledger entry**.
Approval does. A capture is evidence plus a draft; the ledger is a decision.

## 2. Client journeys (multi-hit by design)

### 2.1 Capture in two seconds

| # | call | body |
| --- | --- | --- |
| 1 | `POST /api/captures` | `{"kind":"share","raw_text":"KOPI KENANGAN 18.000","idempotency_key":"<uuidv7>"}` |
| 2 | `POST /api/captures` (multipart) | one `file` part — the receipt photo, up to `ArtifactMaxBytes` (10 MiB) |

`202` when the row is new, `200` when the dedupe key already knew it — both carry the
capture, so a retry after a network drop returns the same row instead of creating a twin.
The dedupe key is `sha256` of `kind`, `idempotency_key`, `artifact_hash` and `raw_text` joined
with a NUL byte (`\x00`); it is `UNIQUE` in the table, so the uniqueness is the guard,
not a client check.

`kind` is `share`, `image`, `email`, `statement`, `recurring` or `manual`. `raw_text` is
capped at 8000 characters. Three things happen before the response leaves, and the third
is visible in it:

1. the payload is sealed (AES-256-GCM, `v1:` envelope) before it touches a column;
2. the row is inserted and the artifact written;
3. when an extraction provider is active, the request itself submits what the rail reads — the uploaded
   file, or, when the capture carries no file, the sealed line as `dictation.txt` — so the `202`
   already carries what the rail said: `extracting` with a `job_ref`, or `pending` with the sealed `draft_json`
   written when the rail answered in one call. A refused document comes back `pending` with
   `extraction_error`. `retry` polls a `job_ref` the rail accepted, using the provider recorded on
   the capture.

The insertion order is what makes the submit safe: the row goes `pending → extracting`
through a compare-and-swap that only succeeds while the row has no `job_ref`, so the
request and the worker's five-second sweep can never send the same document twice. A claim
whose holder died before the rail answered is retried by that sweep once
`ExtractionClaimStale` (10 minutes) has passed. Providers are SnapToJSON and the
OpenAI-compatible OpenAI, OpenRouter and OpenCode Go presets, saved under Manage → Receipt
reading with exactly one active; there is no vendor fallback, so an instance without an active
provider keeps every capture manual and never claims one.

Malformed JSON on `POST /api/captures` maps to `400 invalid_request`; unknown fields on
`PATCH /api/captures/{ref}` map to `400 invalid_json`.

So the first response is the whole story from the shortcut's point of view: the capture
exists and it is safe. Status `pending` means "a human must decide", `extracting` means
"a machine is reading it".

### 2.2 The review queue

| # | call | notes |
| --- | --- | --- |
| 1 | `GET /api/captures?status=pending` | newest first by `received_at`, then `id`, whatever the status |
| 2 | `GET /api/captures?refs=<ref>` | refresh exactly the rows on screen after a decision |
| 3 | `GET /api/captures/{ref}/artifact` | the receipt bytes, `Content-Disposition: attachment`, `Cache-Control: private, no-store` |
| 4 | `PATCH /api/captures/{ref}` | one action: `approve`, `reject`, `match` or `retry` |

`approve` needs the fields a ledger entry needs, because that is what it will write:

```json
{"action":"approve","occurred_on":"2026-02-14","currency":"IDR",
 "postings":[{"account_ref":"<Cash>","amount_minor":"-18000"},
             {"account_ref":"<Unsorted>","amount_minor":"18000"}],
 "note":"coffee"}
```

The approve body may carry a **payee**: optional `payee_ref` is resolved through
`PayeeSource.PayeeByRef` and stored on the entry, while the postings carry the money. It
answers `201` with `{entry, capture}`: the entry, capture status and resolution, and both
audit rows are written in one transaction, so a failed step leaves no orphan ledger entry.
`failed` and `extracting` rows are approvable by hand through `pending`; `rejected` and `duplicate`
rows are already resolved and refuse approval. The `match` action links the capture to
an entry that already exists instead — `200`, status `duplicate`, no ledger write — and
an integer `payee_id` is an unknown field, so it answers `400 invalid_json`.

`reject` takes `{"action":"reject","reason":"not mine"}` — the reason is sealed into
`resolution_note` and the row becomes `rejected`; the artifact stays until the worker
reclaims it after `ArtifactRetention` (720h), after which the download route answers
`410 gone` while the row survives.

`retry` re-reads the vendor job named by `job_ref` and maps the report onto an unresolved
row. A capture that was never submitted has no `job_ref`, so it answers `409 invalid_state`;
a resolved row answers `409 capture_resolved`, including when approval lands while the
vendor is answering.
UAT covers retry polling a SnapToJSON job, retry refusal with no rail, and an unbalanced approval.

The response is `{entry, capture}` for `approve` — the posted entry and the resolved
capture in one body, so the review screen advances without a second read. The review form keeps
the draft's own currency and total when the instance supports it (falling back to base with a
blank amount for an unsupported currency), and the ledger resolves the rate for the approval.

### 2.3 The queue the worker fills

A due recurring rule appears here as `kind: "recurring"`, `status: "pending"`, with a
sealed draft carrying `recurring_rule_ref`, `payee_ref`, `account_ref`, `category_ref`,
`amount_minor`, `currency`, `due_on` — exactly the fields the approve call needs, pre-filled.
Approving it posts with `recurring_rule_ref` set, and the unique index
`(recurring_rule_ref, occurred_on)` is what makes a double tap impossible. Details in
[F5](./05-recurring.md).

### 2.4 Mail intake

| # | call | notes |
| --- | --- | --- |
| 1 | `GET /api/google` | the `mailbox` object says whether a mailbox is authorised at all |
| 2 | `GET /api/intake` | `{"enabled":false,"watchlist":[]}` on a fresh instance |
| 3 | `PATCH /api/intake {"enabled":true,"watchlist":[{"kind":"sender","pattern":"bank.example"}]}` | the watchlist *is* the provider query: sender domains, exact addresses and subject phrases, up to 50 |
| 4 | `POST /api/intake/run` | `{"indexed":1,"captured":1,"skipped":0,"failed":0,"unchanged":0}` |
| 5 | `GET /api/intake/messages?q=kopi` | each mail's subject, sender, snippet and status, searchable across all three plus the body |
| 6 | `GET /api/intake/messages/{ref}` | the same row plus the capped plaintext body |
| 7 | `POST /api/intake/messages/{ref}/refresh` | a newer revision becomes a **new** row (the old one gets `superseded_by`); a deleted mail is marked `gone` |

The watchlist shapes the poll, so a mail nothing watches is never read — there is no
"accept everyone" mode and an empty watchlist polls nothing (`422 no_watchlist` on save).
One run is one listing call and one read per **unseen** handle, capped at 50; the provider
reads `after:` as a date, so the instance asks for two days and the handle diff is what
makes the run exact. `skipped` means an empty body or a dedupe hit; `409 intake_disabled`
means polling is off. The first PDF or image attachment becomes the capture's sealed
artifact, so the rail reads the receipt itself; the body is plaintext and capped, cleared
after `APP_MAIL_RETENTION` (default 90 days) while the row and its evidence stay.
Multipart receipt uploads are shipped in §2.1; IMAP is a separate gap.

## 3. Backend, end to end

```
POST /api/captures        Handler.Captures.Create → Module.Captures.Create
                          → sealer.Seal(raw_text)
                          → Filestore.Put(bytes)
                          → one TX: Sqlite.InsertCaptureWithArtifact (capture, payload, artifact row)
                          → Sqlite.ClaimExtraction (pending → extracting, compare-and-swap)
                          → Captures.Extract (vendor, in the request) → Sqlite.UpdateCaptureIfUnresolved
GET  /api/captures        Handler.Captures.List   → Module.Captures.List (unseals payloads)
PATCH/api/captures/{ref}  Handler.Captures.Patch  → Module.Captures.Approve
                          → entity.Capture.Transition (failed/extracting via pending)
                          → Module.Ledger.Build → Repository.Sqlite.Approve
                          (entry, postings, capture and audits in one transaction)
                        → Module.Captures.Reject / Retry
GET  …/artifact           Handler.Captures.Artifact → ArtifactByCaptureRef → Filestore.Open
                          (AES-256-GCM, plaintext sha as AAD, gunzip when stored gzipped)
POST /api/intake/run      Handler.Intake.Run → Module.Intake.Poll → Repository.Gmail.List (watchlist)
                          → Sqlite.KnownMailRefs → Repository.Gmail.Fetch per unseen handle
                          → Module.Captures.Create per readable message
                          → Repository.Sqlite.InsertMailMessage (subject, sender, body)
```

- **The state machine is enforced, not documented.** `entity.captureTransitions`:
  `extracting → pending|failed`, `failed → pending|extracting|rejected`,
  `pending → approved|rejected|duplicate`, `duplicate → pending`, `approved → ∅`,
  `rejected → pending`. Anything else is `409 invalid_state`; a decision on an already
  decided row is `409 capture_resolved`.
- **Approve is one atomic ledger write with a paper trail.** The entry is built and
  zero-sum checked before the write, then `Repository.Sqlite.Approve` rechecks the sum
  and inserts the entry and postings, stamps `resolved_entry_ref`, `resolved_at` and
  status, and appends `entry/created` and `capture/approve` in one transaction. A step
  that fails rolls the whole approval back; the acting token is in `actor_ref`.
- **The artifact is outside the database.** Bytes live at
  `./data/artifacts/<sha[0:2]>/<sha[2:4]>/<sha256>`, gzipped when compressible, encrypted
  with a key derived from `APP_SECRET`; the `artifacts` row keeps metadata only. A
  rejected capture's blob is reclaimed only when no other live artifact or import batch
  references the hash. A deleted file is a missing document, never a broken capture —
  the route answers `404` (gone from disk) or `410` (`deleted_at` stamped by the worker).
  The bytes are written first and the capture, payload and artifact row commit in one
  transaction, so a failed write leaves no capture claiming a missing document and a
  retry reuses the bytes.
- **The mail reference is content-free.** `mail_messages` stores the provider handle,
  thread, revision and outcome; the body stays sealed in `capture_payloads.raw_text`. That is why
  a listing never leaks an email and `refresh` can be honest about what changed.

## 4. RRR

### Requirements

1. A capture call must succeed with **no account, no category and no amount** — one
   photograph or one pasted string is a complete request.
2. The same bytes twice must produce one row. Dedupe is a UNIQUE index on a hash of
   `(kind, idempotency_key, artifact_hash, raw_text)`, so a retried share is `200`, not a twin.
3. No capture transition may reach `approved` except through an entry built and
   zero-sum checked before the write and rechecked inside the insert transaction.
4. `failed` and `extracting` rows are approvable by hand through `pending`; no
   user-facing action unmatches a resolved row. Internal transitions exist for
   `duplicate → pending` and `rejected → pending`, but there is no unmatch route. `retry`
   needs a pending row with a `job_ref` and polls the vendor job; its write is conditional
   so an approval during the vendor call wins.
5. The receipt must be downloadable byte for byte, or answer `410 gone` after retention —
   never a silent `404` for a file the worker reclaimed.
6. Rejecting keeps evidence: the row, the sealed reason and the artifact (until
   retention) all survive. Nothing is deleted.
7. A mail that becomes a capture is traceable both ways: `mail_messages.capture_ref`
   points forward, the review queue shows the capture. A refresh produces a new capture
   and never mutates the old one.
8. Capture payloads are sealed at rest; a client can never observe a plaintext column.

### Risks

| risk | why it hurts | mitigation |
| --- | --- | --- |
| vendor outage mid-extraction | the user's receipt sits in `extracting` or `failed` with an `extraction_error` | the row is still there and still approvable by hand: `approve` needs only the postings the user typed, and normalization through `pending` happens inside the same transaction |
| `retry` on a never-submitted capture | confusing "why does retry fail" for the user | it is `409 invalid_state` because there is no `job_ref`; the UI should hide retry unless `status = failed` **and** `job_ref` is non-empty |
| an approve names a payee that does not exist | the approval is refused after the user has picked everything | it is `404 not_found`, the capture stays `pending`, and the client resolves the ref from `GET /api/payees?query=` first |
| duplicate receipts across channels | the same email and the same photo would double-count | the dedupe key includes `kind`, so identical bytes through two channels are two rows — intentionally: they are two pieces of evidence. The ledger only ever sees the one the user approves |
| one artifact per capture | a multi-page statement cannot be one capture | `UNIQUE (capture_ref)` on artifacts; a statement is imported through [F6](./06-statement-import.md) instead |
| watchlist match is only as precise as the provider | a subject phrase matches more than intended | the mailbox screen shows the pattern verbatim, and the message list shows what arrived, so a wrong watch is visible and cheap to narrow |

### Rollout

1. **Ship the shortcut before the review screen.** `POST /api/captures` with
   `kind: "share"` and a `idempotency_key` is useful on day one — captures accumulate, nothing
   lands in the ledger, nothing can be corrupted.
2. **Ship the review queue next**, reading `GET /api/captures` and writing `approve` /
   `reject`. Keep the artifact viewer behind the queue: it is the most expensive call
   (decrypt + stream) and the least frequent.
3. **Ship mail intake last.** It depends on a Google or IMAP authorisation (F1 §2.3) and
   on an allowlist the user understands; enable it with `PATCH /api/intake` only after a
   manual `POST /api/intake/run` returned `created > 0` with zero `failed`.
4. Rollback is disabling intake (`{"enabled":false}`) and hiding the queue: captures
   already approved are ordinary ledger entries and need no migration.

## 5. Acceptance criteria

```gherkin
Scenario: A share becomes one capture, and a replay does not duplicate it
  When I send a POST to "/api/captures" with:
    """json
    {"idempotency_key":"cap-1","kind":"share","raw_text":"KOPI 18.000"}
    """
  Then the response status is 202
  And the response body has status "pending"
  When I send the same POST to "/api/captures" again
  Then the response status is 200
  And the store holds 1 "captures" row

Scenario: An unknown kind is refused before anything is stored
  When I send a POST to "/api/captures" with:
    """json
    {"kind":"receipt"}
    """
  Then the response status is 422
  And the error code is "unknown_capture_kind"

Scenario: Approving a capture posts one entry and resolves the capture
  Given a pending capture "receipt"
  When I send a PATCH to "/api/captures/{{ref}}" with:
    """json
    {"action":"approve","occurred_on":"2026-02-14","currency":"IDR",
     "postings":[{"account_ref":"{{account:Cash}}","amount_minor":"-18000"},
                 {"account_ref":"{{account:Unsorted}}","amount_minor":"18000"}]}
    """
  Then the response status is 201
  And the response body carries "entry" and "capture"
  And the capture status is "approved"
  And the store holds 1 "entries" row
  And the journal holds 1 "capture" row with action "approve"

Scenario: Unbalanced postings are refused and the capture stays pending
  Given a pending capture "receipt"
  When I send a PATCH to "/api/captures/{{ref}}" with postings that do not sum to zero
  Then the response status is 422
  And the error code is "postings_not_balanced"
  And the capture status is still "pending"

Scenario: A decided capture cannot be decided twice
  Given an approved capture "receipt"
  When I send a PATCH to "/api/captures/{{ref}}" with:
    """json
    {"action":"reject","reason":"changed my mind"}
    """
  Then the response status is 409
  And the error code is "capture_resolved"

Scenario: The receipt downloads and then reports retention honestly
  Given a capture with an artifact
  When I send a GET to "/api/captures/{{ref}}/artifact"
  Then the response status is 200
  And the body is the uploaded bytes
  When the worker reclaims that artifact
  And I send a GET to "/api/captures/{{ref}}/artifact"
  Then the response status is 410
  And the error code is "gone"

Scenario: Intake is off until it is configured
  When I send a POST to "/api/intake/run"
  Then the response status is 409
  And the error code is "intake_disabled"
  When I send a PATCH to "/api/intake" with:
    """json
    {"enabled":true,"watchlist":[{"kind":"sender","pattern":"Bank.Example"}]}
    """
  Then the response status is 200
  And the stored watchlist is "bank.example"
```

## 6. What this page does not promise

- No `group_label` filter on the queue, no unread counts, no push.
  `extracted` (a provider pushing a draft) is not implemented. A capture is resolved by
  `approve`, `reject` or `match`; a correction to the entry it produced is
  `PATCH /api/entries/{ref}` ([F3](./03-ledger.md)), not a capture action.
- No PDF parsing, no vendor-side draft push (`extracted`), no completeness gate.
- Mail attachments beyond the first PDF or image are not captured, and only that one document
  becomes an artifact; the rest are named in nothing. Multipart receipt uploads are shipped in §2.1.
