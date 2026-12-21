# GET /api/bootstrap

**Auth.** None. This is a public route in the public mux: no credential is read and none is resolved. It is the only read a client can make before it holds anything, and it deliberately carries no fact about who may walk in.

## Purpose

The one read a client needs before it holds a credential: it says whether onboarding
finished — `false` means the wizard at `/setup`, `true` means the sign-in screen — and it
carries the boot state that proves which build is answering. The wizard is a client-side door
only: it is served like any other screen, and the session `POST /api/setup` needs is bought by
its first field, which takes the password the boot printed.

## Upstream

The first screen of a fresh instance, and any client that wants to know whether the ledger
has been opened before it asks for a password.

## Downstream

`Module.Settings.Load` → the sealed `settings` row (its base currency), `Module.Settings.LoadExtraction`
→ only whether the active provider has a saved key, `Repository.Sqlite.Setting` → the
`setup_completed_at` and `worker_last_run_at` rows, and `Health.SchemaVersion` → the applied
migration. No account, no entry, no payee and no secret is read or returned, and nothing here says
whether the instance has an owner: it always does, because the boot writes one.

## Path / query params

None.

## Body

None.

## Response

`{"setup_completed":false,"base_currency":"IDR","timezone":"UTC","currencies":["AUD","BRL","CAD","CHF","CNY","EUR","GBP","IDR","JPY","USD"],"extraction_enabled":false,"ai_assistance":false,"version":"v1.4.0+3f9a1c2","started_at":"2026-02-14T09:00:00Z","schema_version":8,"worker_last_run_at":"2026-02-14T09:01:07Z","artifact_max_bytes":10485760}`

`artifact_max_bytes` is the ceiling this instance enforces on one capture file, straight from
`APP_ARTIFACT_MAX_BYTES` (`10485760` by default). A client refuses an oversized photo with it instead
of spending an upload to be told `422 invalid_request`.

`currencies` is what the stored ECB sheet carries, sorted, `EUR` first among them: the codes this
instance can price, which is exactly the set `POST /api/setup` accepts as `base_currency`. It is an
empty array when nothing is stored yet (a boot without network), and the claim screen then falls
back to the codes this build knows.

## Errors

`500 internal_error` when the settings row, the `setup_completed_at` row, the schema version
or the heartbeat cannot be read; the body is the generic message and the cause goes to the log.

`extraction_enabled` states whether Manage → Receipt reading has an active provider with a saved
key; it changes on the next request after the provider map is saved, switched or cleared, without a
restart.

## Limitations

It is a mode, not a secret, and it is deliberately narrow: no account, no amount, no
credential. There is no `claimable` and no open window — a fresh instance is protected from
its first boot by the password the process generated and printed once, so this route never
says whether someone may walk in.
One boolean, `setup_completed`, reports the `setup_completed_at` marker itself: whether
`POST /api/setup` finished. An instance claimed by an earlier build reads `false` there even
though it carries a password, so the client shows the wizard and the wizard's `POST` answers
`409` once. `base_currency` before setup is the default (`IDR`), so a client must not treat it
as the chosen one while `setup_completed` is `false`.



---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant H as Bootstrap handler
    participant S as Settings module
    participant R as Sqlite store
    UI->>H: GET /api/bootstrap
    H->>S: Load()
    S-->>H: settings (base_currency, timezone)
    H->>R: Setting(setup_completed_at)
    R-->>H: found or absent
    H-->>UI: 200 setup_completed, base_currency, timezone, flags
```
