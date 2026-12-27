# GET /api/meta

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.
A fresh instance answers this route without a credential, because none exists yet; once setup has set one, the root credential (or a token with the four read scopes) is required.

## Purpose

One authenticated round trip fills the shell: settings, every account with its derived
all-time balance, every payee, every recurring rule and the embedded currency list.
Collections are complete, not first pages, and empty collections are `[]`.

It also carries `app_secret`, the 16-hex fingerprint of the key that sealed this database. It is
not the secret, but it is the fact that proves a restored file matches its `APP_SECRET`, and that
is a fact for the operator rather than for the internet — which is why it lives here and not on
`/healthz`.

## Upstream

PWA bootstrap and agents discovering account, payee and recurring-rule refs.

## Downstream

`Module.Settings.Load`; `Repository.Sqlite.ListAccounts`;
`Repository.Sqlite.BalancesByAccount` (`SUM(base_amount_minor)` grouped by account through today in `APP_TIMEZONE`, future-dated entries excluded);
`Repository.Sqlite.ListPayees`; `Repository.Sqlite.ListRecurring`;
`entity.Currencies()`; `constant.Scopes()` (compiled-in scope catalogue, no table).

## Path / query params

None.

## Body

None.

## Response

```json
{
  "app_secret": "41539bfba9c4a1ec",
  "settings": {
    "base_currency": "IDR",
    "timezone": "UTC",
    "extraction_enabled": false,
    "ai_assistance": false
  },
  "accounts": [{
    "ref": "00000000000000000000000000000003",
    "name": "Cash",
    "kind": "asset",
    "currency": "IDR",
    "base_amount_minor": "0",
    "archived": false
  }],
  "payees": [{
    "ref": "00000000000000000000000000000004",
    "name": "Kopi Kenangan",
    "default_account_ref": "00000000000000000000000000000003",
    "default_category_ref": "00000000000000000000000000000002",
    "archived": false,
    "created_at": "2026-02-14T08:00:00Z"
  }],
  "recurring": [{
    "ref": "00000000000000000000000000000005",
    "payee_ref": "00000000000000000000000000000004",
    "account_ref": "00000000000000000000000000000003",
    "amount_minor": "25000",
    "currency": "IDR",
    "cadence": "monthly",
    "interval_n": 1,
    "business_day_shift": "none",
    "next_due_on": "2026-03-20",
    "origin": "user",
    "state": "active",
    "created_at": "2026-02-14T08:00:00Z"
  }],
  "currencies": [{"code":"IDR","minor_units":0,"symbol":"Rp"}]
}
```

Each account and payee also carries its optional free-form `metadata` object when set; the web
app keeps the appearance block (`icon` preset, uploaded `icon_hash`, hex `color`) there. A
asset or liability account with a facility state also carries the derived `credit` block
(available, on hold, used, limit, statement and due date) beside `metadata`.

The settings block is the same shape as `GET /api/settings`, including
`timezone`. `settings.extraction_enabled` is true when the active provider has a usable saved
configuration (a key, plus a `schema_id` for SnapToJSON; saved through
[`PATCH /api/settings/extraction`](./PATCH_api_settings_extraction.md), with the legacy
[`PATCH /api/settings/snaptojson`](./PATCH_api_settings_snaptojson.md) still accepted). The key
itself is never in this payload. `settings.ai_assistance` reports whether the built-in assistant
has a saved OpenAI-compatible provider selected (`GET/PATCH /api/assistant`). The two are
independent capabilities.

The handler follows every repository cursor internally, in the same sort order as each
list endpoint, so the normal 200-row list cap does not truncate this bootstrap payload.

## Errors

`403 forbidden` — a token is missing one of the four embedded-collection read scopes; no collection is read.
`500 internal_error` — settings, an account page, balances, payees or recurring rules cannot be read.

## Limitations

Balances are all-time, not per month. Capture/import/export queue counts are not part
of meta; read those from their list routes. `settings.timezone` is read-only: it is set
once at the first boot from `APP_TIMEZONE` (default `UTC`).

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as PWA shell
    participant H as Meta handler
    participant S as Settings module
    participant DB as SQLite
    UI->>H: GET /api/meta
    H->>S: Load()
    H->>DB: page accounts, payees and recurring rules until exhausted
    H->>DB: SELECT account_ref, SUM(base_amount_minor) GROUP BY account_ref
    H->>H: attach embedded currency list
    H-->>UI: 200 settings, accounts, payees, recurring, currencies
```

`scopes` is the catalogue a token may be minted with: `*` and `admin` first, then each group read
before write — the same list `POST /api/tokens` validates against (`422 invalid_scope` otherwise).
The SPA's token screen renders it rather than keeping its own copy, so the screen cannot offer a
scope the API would refuse.
