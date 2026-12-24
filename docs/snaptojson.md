# What SnapToJSON sends, and what it must answer

Spenicle reads a receipt through one provider rail at a time - see
[`extraction.md`](./extraction.md) for the provider-agnostic contract and BYOK setup. This page
is the SnapToJSON rail's contract: the request, the job report envelope, and the schema of the
object inside it, which every provider's answer is validated against.

The machine-readable schema is [`snaptojson-schema.json`](./snaptojson-schema.json).

## The request

One partner route, `POST /partner/v1/snaps`, called twice per capture. The credential is the raw
saved SnapToJSON project key (`s2j_<43 base64url chars>`) in the `Authorization` header, with no
`Bearer ` prefix. `Accept: application/json` is sent on both calls.

| call | body | answer |
|---|---|---|
| submit | multipart form-data with `schema_id` (the saved schema version ref) plus one `file` part - the artifact's filename and content type; a dictated line arrives as `dictation.txt` / `text/plain; charset=utf-8` | `200` or `202` with the unified job report below |
| poll | multipart form-data with only `job_id` holding the `job_id` of the first answer - no file and no other fields | the same report, told again |

The vendor's partner route also accepts optional `context` and `job_id` fields on submit; this
binary sends only `schema_id` and `file`. `schema_id` is saved with the SnapToJSON API key under
Manage -> Receipt reading and is required: the partner route has no fallback schema.

The vendor reads at most 10 MiB per file, and that ceiling holds whatever `APP_ARTIFACT_MAX_BYTES`
says: our limit decides whether the bytes are stored, theirs decides whether they can be read.

Anything other than `200`/`202` carries the error envelope `{"error":{"code","message"}}`. The
rail keeps `code: message`; a failed submit records it on the capture as `extraction_error` and
leaves the capture retryable, and the artifact stays.

## The report envelope

```json
{
  "job_id": "0123456789abcdef0123456789abcdef",
  "status": "COMPLETED",
  "kind": "schema",
  "schema": {
    "key": "default",
    "preset_code": null,
    "schema_id": "0123456789abcdef0123456789abcdef",
    "version": 1
  },
  "result": {
    "data": {},
    "pages": null,
    "valid": true,
    "violations": [{ "pointer": "/total", "error": "expected digits" }]
  },
  "error": null,
  "usage": {
    "cached": false,
    "prompt_tokens": 1500,
    "completion_tokens": 150,
    "total_tokens": 1650
  },
  "activity": {
    "attempts": 1,
    "duration_ms": 117,
    "provider": "openai",
    "model": "fake-vision-1",
    "events": []
  },
  "poll_interval_seconds": 5,
  "created_at": "2026-12-22T00:00:00Z",
  "updated_at": "2026-12-22T00:00:01Z"
}
```

| field | required | meaning |
|---|---|---|
| `job_id` | yes | the id to poll with. Stored on the capture as `job_ref`, and the only way back to the answer |
| `status` | yes | `REGISTERED` and `EXECUTING` are read as still running; `COMPLETED` and `FAILED` are terminal |
| `kind` | yes | `schema` for the partner schema route; parsed and not stored |
| `schema` | on schema jobs | the schema version the job ran with (`key`, `preset_code`, `schema_id`, `version`); parsed and not stored |
| `result` | when `COMPLETED` | the answer; `null` while running or on failure |
| `result.data` | when `COMPLETED` | the object described by the schema below, stored byte for byte |
| `result.valid` | when `COMPLETED` | the rail's own verdict on its own `data`. `false` is kept, not thrown away: a draft a person can correct beats a silence |
| `result.violations` | when `COMPLETED` | `pointer` is a JSON Pointer into `data`, `error` is one sentence for the reader; always an array |
| `result.pages` | optional | pagination details for a paginated document; `null` otherwise |
| `error` | on `FAILED` | `{"code","message"}` from the vendor; `null` otherwise. Stored on the capture as `code: message` |
| `usage` | optional | token and cache accounting; parsed and not stored |
| `activity`, `poll_interval_seconds`, `created_at`, `updated_at` | optional | the vendor's job timeline and polling hint; parsed and not stored |

Spenicle stores the completed report's `data`, `valid` and `violations` as
`capture_payloads.draft_json` - sealed, never edited, never deleted - and answers it back through
`GET /api/captures/{ref}` as `draft_json`, so a reviewer sees the same fields the rail sent.

## The object in `data`

```json
{
  "merchant": "KOPI KENANGAN",
  "occurred_on": "2026-11-29",
  "currency": "IDR",
  "total": "25000",
  "subtotal": "22000",
  "tax": "3000",
  "items": [{ "description": "Kopi Susu", "amount": "25000", "quantity": 1 }],
  "payment_method": "BCA",
  "reference": "INV/2026/11/0042"
}
```

Four fields are required - `merchant`, `occurred_on`, `currency`, `total` - and everything else is
optional, because a till receipt and a forwarded email do not print the same things. The rules that
matter, and why:

- **Money is an integer in minor units, in a string.** `"25000"` is Rp 25,000, never `25000.0` and
  never `"25.000"`. The ledger holds no floats anywhere, and a rail that sends one is refused rather
  than rounded.
- **A day is `YYYY-MM-DD` from the document.** Not the time it was read, not a timestamp with a
  zone: Spenicle files the entry under the day the money moved.
- **A currency is the document's own.** Omit the field rather than guess; a wrong currency turns into
  a wrong exchange rate, which turns into a wrong balance that nobody can find again.
- **`data` is always an object, and unknown keys are allowed.** The rail may add what it reads; the
  extra fields are stored and ignored.

## What Spenicle does with it

The draft is stored sealed, shown beside the capture, and used to prefill
`/ledger/new?mode=manual&capture={ref}` (the legacy `/manage/captures/{ref}/draft` redirects
there), the shared entry composer with the rail's own answers. The form is then verified rather
than typed, and its **Save entry** is the approval: every field below is a starting value a person
can change, and a field the rail did not answer is left empty.

| draft field | prefill |
|---|---|
| `merchant` | the payee, matched by name against the payees you already saved. A name nobody saved is not created silently, because approving an entry is the only thing that writes one |
| `occurred_on` | the entry's day, when it is an ISO calendar day |
| `total` | the amount, only when the document is already in the instance's currency. A foreign total is shown in the panel and left for you to price, since converting it needs a rate the form has no field for |
| `currency` | decides whether `total` is applied; it is also printed beside the total so a wrong code is visible |
| `payment_method` | the account, matched by name against your asset accounts (`BCA Debit` finds `BCA`); when nothing matches, the matched payee's default account is used |
| the suggested category | `GET /api/categorization/suggest` answers from the matched payee's default, then the live rules, then the seeded `Unsorted` fallback; the form shows which one answered and keeps it editable |
| `items` | the note, up to six lines of it, so the entry says what was bought |
| `subtotal`, `tax`, `reference` | shown in the panel for the reader; an entry holds one amount |
| `valid: false`, `violations` | shown in the panel, above the form. The prefills that did arrive are kept, so the reader corrects a field instead of retyping the receipt |

`recurring_rule_ref` is the one key Spenicle's own drafts carry, and it is what links a capture back
to the rule that queued it.

## What this contract does not promise

No confidence score, no bounding boxes, no vendor-specific extras in the required set: a rail that
answers only the four required fields is compliant, and Spenicle's review screen has to work with
an empty form anyway.
