# POST /api/setup

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden` ("this route needs the root credential"), even with `admin` or `*`. A request with no credential is `401 unauthorized`; there is no open mode to pass it through.

## Purpose

Finish onboarding: name the owner, replace the password the boot printed with the owner's
own, choose the base currency and optionally seed accounts with opening balances. The name,
the password hash, the currency, the accounts, the
balanced entries, the settings and the completion marker commit together, so a
half-claimed instance cannot exist; a second call is `409 base_currency_locked` even
when the first call created no entries.

## Upstream

The first-run wizard.

## Downstream

`Module.Settings.Setup`: read the current sealed settings, validate the request,
compute today's date in the stored timezone, then call
`Repository.Sqlite.CompleteSetup` under `BEGIN IMMEDIATE`.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | yes | 1–80 characters, trimmed; the owner's display name, shown by the shell and used to identify nobody |
| `password` | string | yes | 12–200 characters, trimmed; replaces the generated password in the `users` row as a PBKDF2 hash |
| `base_currency` | string | yes | ISO 4217, case-insensitive; `empty_setup` when absent |
| `accounts` | array | no | at most 100 opening accounts |
| `accounts[].name` | string | yes | trimmed, ≤ 80 characters; unique per `kind` in the request |
| `accounts[].kind` | string | yes | `asset`, `liability`, `equity`, `expense`, `income` |
| `accounts[].opening_balance_minor` | string | yes | nonzero signed minor units; wire money is a string |

`Opening balance` is reserved for the equity account the server creates as the
contra account. Existing non-archived accounts are reused by `name` + `kind` and
updated to the chosen base currency. An archived match refuses the whole setup.
Opening entries are dated today in `APP_TIMEZONE`; the client cannot backdate them.

## Response

**200** `{"name":"Ucup","base_currency":"USD","timezone":"UTC","extraction_enabled":false,"ai_assistance":false}`

The response carries no credential, and the caller does not need one: it called this route
with a session, and that session survives the password change — the row it points at is
renamed, not replaced. Every *other* session of that owner keeps working too, because this
is the one place a password changes without a revoke; [`POST /api/password`](./POST_api_password.md)
is the one that ends them all.

## Errors

`422 weak_password` when the password is under 8 characters, over 200, or misses one of a lower
case letter, an upper case letter, a digit and a symbol, and for a `name`
that is absent or over 80 characters;
`422 empty_setup` when `base_currency` is absent; `422 unsupported_currency` when the stored
sheet carries no rate for that code, so the ledger could not price a foreign entry at all (the
check passes when the sheet is empty, because a boot without network must not lock a household
out of its own instance); `422 invalid_request` for a currency
code this build does not know (binding rejects it before the module runs), for an invalid account, duplicate
`name` + `kind`, zero balance or the reserved account name; `409 base_currency_locked`
once setup has completed or a legacy database already has entries; `409 invalid_state`
when a matching account is archived; `409 setup_conflict` when settings changed while
the request was being saved.

## Limitations

**There is no open window before this call lands.** The first boot writes the owner row with
a password it generates and prints once, so this route is reachable only by whoever holds
that password and a session from it. A browser holding nothing still reaches the form: the
wizard at `/setup` is public client-side, its first field takes that printed password and
signs in with it, and only then does it call here. `GET /api/bootstrap` answers
`setup_completed: false` until this call finishes, which is what sends a client here.

The row is renamed and re-hashed in place: a second `users` row is never inserted, because
two of them would leave the printed password working forever. Lose the printed password
before this call and the only way back is a fresh database, which costs the sealed receipts
— so finish the wizard before exposing the port.

Accounts are optional: currency-only setup remains valid and still locks the ledger.
Each requested account receives one `adjustment` entry with two postings, against the
dedicated `Opening balance` equity account. No opening equity account is created for
currency-only setup. The base currency cannot be changed afterwards, reversing entries
does not unlock it, and `PATCH /api/settings` refuses it. `timezone` is never settable
through the API. Both fields stay in every settings payload, with no `omitempty`, so a
client never has to guess a missing default.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Setup handler
    participant S as Settings module
    participant DB as SQLite
    C->>H: POST /api/setup {password, base_currency, accounts?}
    H->>S: Setup(password, code, accounts)
    S->>DB: read app_settings and current settings
    S->>S: hash the password, validate, date today, seal settings
    S->>DB: BEGIN IMMEDIATE
    S->>DB: check completion marker, existing entries, expected settings
    alt setup is closed or settings changed
        DB-->>S: rollback
        H-->>C: 409 base_currency_locked or setup_conflict
    else setup is open
        opt accounts supplied
            S->>DB: create or reuse accounts and Opening balance equity
            S->>DB: insert one balanced adjustment entry per account
        end
        S->>DB: write sealed settings and setup_completed_at
        S->>DB: append audit rows and COMMIT
        H-->>C: 200 settings
    end
```
