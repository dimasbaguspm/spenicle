# Spenicle

[![CI](https://github.com/dimasbaguspm/spenicle/actions/workflows/ci.yml/badge.svg)](https://github.com/dimasbaguspm/spenicle/actions/workflows/ci.yml)
[![release](https://img.shields.io/github/v/release/dimasbaguspm/spenicle)](https://github.com/dimasbaguspm/spenicle/releases)
[![image](https://img.shields.io/badge/ghcr.io-spenicle-2496ED?logo=docker&logoColor=white)](https://github.com/dimasbaguspm/spenicle/pkgs/container/spenicle)
[![go](https://img.shields.io/github/go-mod/go-version/dimasbaguspm/spenicle)](./go.mod)
[![licence](https://img.shields.io/badge/licence-source--available-4b5563)](./LICENSE)

**Capture. Keep. Know.** A self-hosted expense tracker for one person. One container, one
SQLite file, no bank credentials, no subscription.

```bash
docker run -d --name spenicle -p 8080:8080 -v spenicle-data:/data \
  -e APP_SECRET="$(openssl rand -base64 32)" \
  ghcr.io/dimasbaguspm/spenicle:latest
```

Open `http://localhost:8080`. The first boot prints a one-time password to the log; sign
in with it, and the setup screen replaces it, names the owner, locks the base currency and
can seed one opening account.

## Screens

![At a glance: what the month did, six months in cash, the queue waiting for you, the biggest category and the newest entries](./docs/screens/dashboard.webp)

| The register | One capture, one decision |
| --- | --- |
| ![Every entry, grouped by month with that month's total, narrowed by the filter rail](./docs/screens/ledger.webp) | ![A capture arrives as text or a photo, and approving it writes the entry](./docs/screens/capture.webp) |

![Analytics: a year in view — kept, money in and out, where it went and who moved it](./docs/screens/analytics.webp)

## How it works

Logging a coffee takes two seconds. **Capture** is one number — typed, snapped or said —
and it never touches the ledger. **Organizing** is a queue you clear later: every capture
waits as a card with amount, payee, day, account and category, and approving it writes the
entry. Missing a day costs nothing, because nothing was due.

The ledger underneath is real double-entry. Every entry is two or more postings that sum
to zero, in its own currency and in the base currency; balances are derived from postings,
never typed. Nothing is deleted — entries are reversed, captures rejected, accounts
archived — and every state change lands in a journal you can read on `/settings/activity`.

## What's inside

- **Three ways in.** Type it, snap it, say it. A photo, a PDF or a dictated line lands in
  the same queue; SnapToJSON reads any of them when its key is set.
- **Accounts, categories, payees** of your own: a register each, archives, and merges that
  move the future without rewriting history.
- **Recurring bills** stage themselves as cards on schedule. Nothing posts itself.
- **Statement import.** `occurred_on,amount_minor,description`, a review draft, and only
  the rows you accept. Duplicates are caught first, and a replayed commit posts nothing.
- **Exports.** The whole ledger as one JSON document or a zip of CSV sheets.
- **FX** for the currencies you spend, with a manual sheet for the days the feed misses.
- **Mail intake** through your own Google OAuth client: the worker queues what looks like a
  receipt.
- **Analytics** by month, category, payee and account, plus saved views.
- **Two credentials.** A session cookie for the browser, a named scoped token for scripts;
  the password is only ever exchanged for one of them.
- **One binary, two processes.** `spenicle http` listens; `spenicle worker` stages, renders,
  polls and prunes. One SQLite file in WAL, one writer at a time.

## Install with compose

```yaml
services:
  spenicle:
    image: ghcr.io/dimasbaguspm/spenicle:1.3.3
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

A **named volume** gets the right ownership by itself. For a bind mount, hand the
directory to the image's uid first: `sudo chown -R 10001:10001 ./data`.

`latest` and `vX.Y.Z` embed the SPA and serve it on the API's port; `server` ships the API
and worker with no SPA bytes; `web` (nginx) and `cli` (bare binary) come from the same
Dockerfile on request. Migrations run on boot, and both processes run under `runsvdir`
from `/data` (`sv status /etc/service/spenicle-worker`).

## First run

There is no open mode. A fresh container writes the owner row with a password it
generates and prints **once**, at `warn`, with the owner ref beside it. From that moment
the instance answers nothing without a credential.

Sign in with that password and finish onboarding: your own password, the base currency,
and optionally one opening account. Nonzero openings post as double-entry adjustments
against `Opening balance`, and the currency locks for good — changing it later would
rewrite history. Lose the printed password before onboarding and the only way back is a
fresh database, so finish the wizard.

## Configuration

| var | default | meaning |
| --- | --- | --- |
| `APP_SECRET` | **required** | ≥ 16 bytes; seals settings and encrypts blobs; identifies the database |
| `APP_TIMEZONE` | `UTC` | IANA name for every calendar decision; set once, at the first boot |
| `SNAPTOJSON_API_KEY` | unset | enables receipt extraction; unset or empty means manual entry |
| `SNAPTOJSON_ENDPOINT` | vendor route | override for a proxy or a staging account |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | OTLP/HTTP collector for spans, metrics and logs |

Every other knob — listen address, data directory, retention, caps, timeouts — is a
constant in `internal/common/config/config.go`, not an environment variable. The password
and the base currency are not variables either; they live in the settings row.

## Backups

Four things, together:

```bash
docker stop spenicle
tar czf spenicle-$(date +%F).tar.gz -C ./data spenicle.db artifacts/ exports/ imports/
docker start spenicle
```

The database, the `artifacts/`, `exports/` and `imports/` directories, and **the
`APP_SECRET` value**. Without the secret, sealed settings, receipt images and exports are
unrecoverable; the ledger itself stays readable in `sqlite3`.

## API and agents

Every screen is the same HTTP API an agent would use. Mint a scoped token in
`/manage/access/token/new` — `GET /api/meta` publishes the scope catalogue the picker
offers — then:

```bash
# queue a receipt
curl -X POST http://localhost:8080/api/captures \
  -H "Authorization: Bearer spl_..." -F kind=image -F file=@receipt.jpg

# read the month
curl 'http://localhost:8080/api/dashboard?from=2026-02-01&to=2026-02-28' \
  -H "Authorization: Bearer spl_..."
```

A token answers only the routes its scopes cover. The root routes (`/api/tokens`,
`/api/password`, `PATCH /api/settings`) are unreachable with one — a token can never mint
another token. `/healthz` and `GET /api/bootstrap` are the only public reads.

## Develop

```bash
mise install          # go, golangci-lint, lefthook, node and pnpm
make dev              # API + worker in one process, SPA on :8080, db in ./data
make dev-web          # SPA with HMR on :5173, proxying /api to :8080
make fresh            # stop, delete ./data, rebuild the SPA, boot a fresh instance
```

`make dev` keeps one secret per checkout in `.dev-secret` (gitignored), so the existing
database stays readable across runs. Go side: `make test`, `make uat` (Gherkin with
containerised mocks, needs Docker), `make lint` (four configs, all at 0 issues). SPA side:
`make web-check`, `make web`. `make` with no target lists everything.

Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first, then [`AGENTS.md`](./AGENTS.md) for the
invariants a change must respect. `make hooks` installs the pre-commit hook that runs the
same checks CI does; CI is the judge either way.

## Where it stops

- **More than one person.** This is one household, one ledger.
- **Bank sync.** No credentials, no scraping; Google OAuth is a mailbox, not a bank link.
- **Multi-currency accounts.** A foreign currency belongs to one transaction; accounts
  settle in the base currency.
- **Envelope budgets.** It answers "can I spend this today", not "Rp 400k left in
  Groceries".

## Docs

[Design](./docs/v2-design.md) · [schema and API](./docs/v2-api.md) ·
[endpoints](./docs/endpoints/README.md) · [screens](./docs/screens) ·
[observability](./docs/observability.md) · [releasing](./docs/releasing.md) ·
[docs checked against the code](./docs/alignment.md).

## Licence

Source-available, not open source: personal use of an unmodified copy, no redistribution,
no commercial use. See [`LICENSE`](./LICENSE).
