<p align="center">
  <img src="web/public/favicon.svg" width="72" height="72" alt="Spenicle" />
</p>

# Spenicle

[![CI](https://github.com/dimasbaguspm/spenicle/actions/workflows/ci.yml/badge.svg)](https://github.com/dimasbaguspm/spenicle/actions/workflows/ci.yml)
[![release](https://img.shields.io/github/v/release/dimasbaguspm/spenicle)](https://github.com/dimasbaguspm/spenicle/releases)
[![image](https://img.shields.io/badge/ghcr.io-spenicle-2496ED?logo=docker&logoColor=white)](https://github.com/dimasbaguspm/spenicle/pkgs/container/spenicle)
[![go](https://img.shields.io/github/go-mod/go-version/dimasbaguspm/spenicle)](./go.mod)
[![licence](https://img.shields.io/badge/licence-source--available-4b5563)](./LICENSE)

**Capture. Keep. Know.** A self-hosted expense tracker for one person. One container, one SQLite
file, no bank credentials, no subscription.

```bash
docker run -d --name spenicle -p 8080:8080 -v spenicle-data:/data \
  -e APP_SECRET="$(openssl rand -base64 32)" \
  ghcr.io/dimasbaguspm/spenicle:latest
```

Open `http://localhost:8080`. The first boot prints a one-time password to the log. Sign in with
it and finish onboarding: your own password, the base currency, and optionally one opening account.

Spenicle is **source-available, not open source**: read it freely, and run an unmodified copy for
yourself. Modifying it, distributing it and commercial use are not granted — see
[`LICENSE`](./LICENSE), which is the PolyForm Strict License 1.0.0.

## In your hand

| Add it in two seconds | Check what arrived | See the year |
| --- | --- | --- |
| ![The bottom bar's plus, spread into type it, snap it and say it](./docs/screens/phone-add.webp) | ![One capture, what arrived and what the rail read, with its two decisions at the thumb](./docs/screens/phone-check.webp) | ![A year kept, money in and out, and the biggest day](./docs/screens/phone-analytics.webp) |

## Two jobs, not one

Logging a coffee takes two seconds. **Capture** is one number, typed, snapped or said, and it never
touches the ledger. **Organizing** is a queue you clear later: a capture waits as a card with an
amount, a payee, a day, an account and a category, and approving it writes the entry. Missing a day
costs nothing, because nothing was due.

The ledger is real double-entry. Every entry is two or more postings that sum to zero, in its own
currency and in the base currency. Balances come from postings, never from a typed figure. Nothing
is deleted: entries are reversed, captures rejected, accounts archived, and every change lands in a
journal you can read on `/settings/activity`.

## What you get

- **Three ways in.** Type it, snap it, say it. A photo, a PDF or a dictated line lands in the same
  queue, and SnapToJSON reads any of them when its key is set.
- **Accounts, categories, payees** of your own, each with a register, an archive and a merge that
  keeps history.
- **Recurring bills** stage themselves as cards. Nothing posts itself.
- **Statement import.** Upload `occurred_on,amount_minor,description`, review the draft, commit the
  rows you accept. Duplicates are caught first and a replay posts nothing.
- **Exports.** The whole ledger as one JSON document or a zip of CSV sheets.
- **FX** for the currencies you spend, with a manual sheet for the days the feed misses.
- **Mail intake** through your own Google OAuth client.
- **Analytics** by month, category, payee and account, plus saved views.
- **Two credentials.** A session cookie for the browser, a scoped token for scripts. The password is
  only ever exchanged for one of them.
- **One binary, two processes.** `spenicle http` listens, `spenicle worker` stages, renders and
  prunes. One SQLite file in WAL, one writer at a time.

## Compose

```yaml
services:
  spenicle:
    image: ghcr.io/dimasbaguspm/spenicle:1.3.5
    container_name: spenicle
    restart: unless-stopped
    ports: ["8080:8080"]
    volumes: ["spenicle-data:/data"]
    environment:
      APP_SECRET: "paste-a-32-byte-secret"
      APP_TIMEZONE: "Asia/Jakarta"          # optional, UTC by default
      # SNAPTOJSON_API_KEY: "..."
      # OTEL_EXPORTER_OTLP_ENDPOINT: "https://otel.example.com"

volumes:
  spenicle-data:
```

A named volume gets the right ownership by itself. For a bind mount, hand the directory to the
image's uid first: `sudo chown -R 10001:10001 ./data`.

`latest` and `vX.Y.Z` embed the SPA and serve it on the API's port. `server` ships the API and the
worker with no SPA bytes, and `web` and `cli` come from the same Dockerfile on request. Migrations
run on boot, and both processes run under `runsvdir` from `/data`.

## First boot

There is no open mode. A fresh container writes the owner row with a password it generates and
prints once, at `warn`, with the owner ref beside it. From that moment the instance answers nothing
without a credential.

Sign in with that password and finish onboarding: your own password, the base currency, and
optionally one opening account. Nonzero openings post as double-entry adjustments against `Opening
balance`, and the currency locks for good. Lose the printed password before onboarding and the only
way back is a fresh database, so finish the wizard.

## Environment

| var | default | meaning |
| --- | --- | --- |
| `APP_SECRET` | **required** | 16 bytes or more. Seals settings, encrypts blobs, identifies the database |
| `APP_TIMEZONE` | `UTC` | IANA name for every calendar decision. Set once, at the first boot |
| `SNAPTOJSON_API_KEY` | unset | Enables receipt extraction. Unset means manual entry |
| `SNAPTOJSON_ENDPOINT` | vendor route | Override for a proxy or a staging account |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | OTLP/HTTP collector for spans, metrics and logs |

Every other knob (listen address, data directory, retention, caps, timeouts) is a constant in
`internal/common/config/config.go`. The password and the base currency live in the settings row.

## Backups

Four things, together:

```bash
docker stop spenicle
tar czf spenicle-$(date +%F).tar.gz -C ./data spenicle.db artifacts/ exports/ imports/
docker start spenicle
```

The database, the `artifacts/`, `exports/` and `imports/` directories, and **the `APP_SECRET`
value**. Without the secret, sealed settings, receipt images and exports are unrecoverable. The
ledger itself stays readable in `sqlite3`.

## API

Every screen is the same HTTP API an agent would use. Mint a scoped token in
`/manage/access/token/new`, then:

```bash
# queue a receipt
curl -X POST http://localhost:8080/api/captures \
  -H "Authorization: Bearer spl_..." -F kind=image -F file=@receipt.jpg

# read the month
curl 'http://localhost:8080/api/dashboard?from=2026-02-01&to=2026-02-28' \
  -H "Authorization: Bearer spl_..."
```

A token answers only the routes its scopes cover. The root routes (`/api/tokens`, `/api/password`,
`PATCH /api/settings`) are unreachable with one, so a token can never mint another token. `/healthz`
and `GET /api/bootstrap` are the only public reads.

## Run it locally

```bash
mise install          # go, golangci-lint, lefthook, node and pnpm
make dev              # API and worker in one process, SPA on :8080, db in ./data
make dev-web          # SPA with HMR on :5173, proxying /api to :8080
make fresh            # stop, delete ./data, rebuild the SPA, boot a fresh instance
```

`make dev` keeps one secret per checkout in `.dev-secret`, so the existing database stays readable
across runs. Go side: `make test`, `make uat` (Gherkin with containerised mocks, needs Docker),
`make lint`. SPA side: `make web-check`, `make web`.

Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first, then [`AGENTS.md`](./AGENTS.md) for the invariants
a change must respect. `make hooks` installs the pre-commit hook that runs the same checks CI does.

## What it is not

- **More than one person.** This is one household, one ledger.
- **Bank sync.** No credentials, no scraping. Google OAuth is a mailbox, not a bank link.
- **Multi-currency accounts.** A foreign currency belongs to one transaction. Accounts settle in the
  base currency.
- **Envelope budgets.** It answers "can I spend this today", not "Rp 400k left in Groceries".

## Read more

[Design](./docs/v2-design.md) · [schema and API](./docs/v2-api.md) ·
[endpoints](./docs/endpoints/README.md) · [screens](./docs/screens) · [landing page](./site) ·
[observability](./docs/observability.md) · [releasing](./docs/releasing.md) ·
[docs checked against the code](./docs/alignment.md).

## Licence

Source-available, not open source: personal use of an unmodified copy, no redistribution, no
commercial use. See [`LICENSE`](./LICENSE).
