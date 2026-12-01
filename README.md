# Spenicle

[![CI](https://github.com/dimasbaguspm/spenicle/actions/workflows/ci.yml/badge.svg)](https://github.com/dimasbaguspm/spenicle/actions/workflows/ci.yml)
[![release](https://img.shields.io/github/v/release/dimasbaguspm/spenicle)](https://github.com/dimasbaguspm/spenicle/releases)
[![image](https://img.shields.io/badge/ghcr.io-spenicle-2496ED?logo=docker&logoColor=white)](https://github.com/dimasbaguspm/spenicle/pkgs/container/spenicle)
[![go](https://img.shields.io/github/go-mod/go-version/dimasbaguspm/spenicle)](./go.mod)
[![licence](https://img.shields.io/badge/licence-source--available-4b5563)](./LICENSE)

A self-hosted expense tracker for one person. One container, one SQLite file, no bank
credentials, no subscription.

```bash
docker run -d --name spenicle -p 8080:8080 -v spenicle-data:/data \
  -e APP_SECRET="$(openssl rand -base64 32)" \
  ghcr.io/dimasbaguspm/spenicle:latest
```

Open `http://localhost:8080` and claim it: choose the password, the base currency and
optionally one opening account. Nothing else is asked at boot.

## Screens

The dashboard answers one question: what did this month cost, and what is still waiting
for me.

![The dashboard: what the month did, six months in cash, the queue waiting for you, the biggest category and the newest entries](./docs/screens/dashboard.webp)

| The register | One capture, one decision |
| --- | --- |
| ![Every entry, grouped by month with that month's total, narrowed by the filter rail](./docs/screens/ledger.webp) | ![A capture arrives as text or a photo, and approving it writes the entry](./docs/screens/capture.webp) |

Analytics keeps the same numbers, split by month, category, payee and account.

![A year in view: kept, money in and out, where it went and who moved it](./docs/screens/analytics.webp)

## The problem

Logging a coffee should take two seconds. Most trackers make it a form with six fields,
so a busy week becomes a backlog, and a backlog becomes a quit. The alternatives are
worse: a spreadsheet with no audit trail, a subscription that wants your bank password,
or a multi-user product for a ledger only you read.

Spenicle splits the two jobs apart. **Capture** is one number, from a share sheet, a
photo or a tap. **Organizing** is a queue you clear later, in five minutes, once a week.
Missing a day costs nothing, because nothing was required.

## What it does

- **Capture in two seconds.** Type an amount, share a bank notification, photograph a
  receipt or forward a mail. A capture never touches the ledger on its own.
- **Review later.** Every capture waits in a queue as a card: amount, payee, day,
  account, category. Approve it, edit it, or reject it with a reason.
- **A real double-entry ledger.** Every entry has at least two postings whose sums are
  zero, in native and base currency. Balances are derived from postings, never typed.
- **Accounts, categories and payees** of your own, with per-entity registers, archives
  and merges that move the future without rewriting history.
- **Recurring bills** (rent, subscriptions) stage themselves as cards on schedule.
  Nothing posts itself, so a price change is caught before it reaches the ledger.
- **Statement import.** Upload a CSV (`occurred_on,amount_minor,description`), review a
  draft, commit the rows you accept. Duplicates are detected before you commit, and a
  replayed commit posts nothing twice.
- **Exports** of the whole ledger as one JSON document or a zip of CSV sheets, rendered
  by the worker and downloadable while retained.
- **FX rates** for the currencies you actually spend, with a manual sheet for the days
  and pairs the daily feed misses.
- **Receipt reading** through SnapToJSON: the worker submits the stored artifact and
  writes a draft you correct. Extraction off is a normal mode, not a broken one.
- **Mail intake** through your own Google OAuth client: the worker polls the inbox and
  queues what looks like a receipt.
- **Analytics** over months, years, categories and payees, plus saved charts.
- **Nothing is deleted.** Entries are reversed, captures rejected, accounts archived, and
  every state change appends to a journal you can read from the UI.
- **Two credentials, two audiences.** A browser signs in once and holds an HttpOnly session
  cookie for ninety days; an agent carries a named, scoped token with a masked preview. The
  password is only ever exchanged for one of them, never sent as a header.
- **One binary, two supervised processes**: `spenicle http` listens, `spenicle worker`
  stages, renders, polls and prunes. One SQLite file, WAL, one writer at a time.

## Install with compose

```yaml
services:
  spenicle:
    image: ghcr.io/dimasbaguspm/spenicle:1.2.0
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

Generate the secret once with `openssl rand -base64 32` and keep it with your backups.
There is no reset: a different secret refuses to boot against this database, because it
is what seals the settings row and encrypts stored blobs.

A **named volume** (above) gets the right ownership automatically. For a bind mount, give
the directory to the image's uid first: `sudo chown -R 10001:10001 ./data`.

Migrations run on boot. The image runs both processes under `runsvdir` from `/data`:
`sv status /etc/service/spenicle-worker` reports the worker, and `docker run --rm
--entrypoint /spenicle -e APP_SECRET=… <image> worker` is a one-shot debug run.

Images: `latest` (and `vX.Y.Z`, `sha-…`) embeds the SPA and serves it on the API's port,
`server` ships the API and worker with no SPA bytes. `web` (nginx) and `cli` (bare binary)
come from the same Dockerfile on request.

## First run

A fresh instance has **no password**, so it is open to whoever reaches the port.

The setup screen asks for the password you want, the base currency and optionally one
opening account; nonzero balances post as double-entry adjustments against an
`Opening balance` account. Completing setup locks the base currency for good, because
changing it later would rewrite history. Claim the instance before you expose it.

## Configuration

| var | default | meaning |
| --- | --- | --- |
| `APP_SECRET` | **required** | ≥ 16 bytes; seals settings and encrypts blobs; identifies the database |
| `APP_TIMEZONE` | `UTC` | IANA name for every calendar decision; set once, at the first boot |
| `SNAPTOJSON_API_KEY` | unset | enables receipt extraction; unset or empty means manual entry |
| `SNAPTOJSON_ENDPOINT` | vendor route | override for a proxy or a staging account |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | OTLP/HTTP collector for spans, metrics and logs; the URL's port wins, else 443 for `https://` and 4318 for `http://` |

Every other knob (listen address, data directory, retention, caps, timeouts) is a
constant in `internal/common/config/config.go`, not an environment variable. The password
and the base currency are not variables either: they live in the app's settings row.

Extraction is SnapToJSON when its key is set, and manual otherwise. There is no other rail:
`.env.example` lists every variable the build reads, and nothing more.

## Backups

Four things, together:

```bash
docker stop spenicle
tar czf spenicle-$(date +%F).tar.gz -C ./data spenicle.db artifacts/ exports/ imports/
docker start spenicle
```

The database, the `artifacts/`, `exports/` and `imports/` directories, and **the
`APP_SECRET` value**. Without the secret, sealed settings, receipt images and exports are
unrecoverable; the ledger itself stays readable in `sqlite3`. That asymmetry is
deliberate.

## API and agents

Every screen is the same HTTP API an agent would use. Create a scoped token in
`/manage/access/token/new` — the scope catalogue is `GET /api/meta`'s `scopes`, so the picker
cannot offer a scope the API would refuse — then:

```bash
# queue a receipt
curl -X POST http://localhost:8080/api/captures \
  -H "Authorization: Bearer spl_..." -F kind=image -F file=@receipt.jpg

# read the month
curl 'http://localhost:8080/api/dashboard?from=2026-02-01&to=2026-02-28' \
  -H "Authorization: Bearer spl_..."
```

A token answers only the routes its scopes cover, and the root-only routes (`/api/tokens`,
`/api/password`, `PATCH /api/settings`) are unreachable with one: a token can never mint
another token. `GET /api/bootstrap` and `/healthz` are the only public reads.

## Develop

```bash
mise install          # go, golangci-lint, lefthook, node and pnpm
make dev              # API + worker in one process, SPA on :8080, db in ./data
make dev-web          # SPA with HMR on :5173, proxying /api to :8080
make fresh            # stop, delete ./data, rebuild the SPA, boot a fresh instance
```

`make dev` keeps one secret per checkout in `.dev-secret` (gitignored) so the existing
database stays readable across runs. `make stop` frees `:8080` and prints where the
process it killed was running, which is how a second checkout on the same port is caught.

Go side: `make test`, `make uat` (Gherkin with containerised mocks, needs Docker), `make
lint` (four configs, all at 0 issues). SPA side: `make web-check` (tsgo, oxlint, oxfmt,
vitest), `make web` to build it. `make` with no target lists everything.

## Contribute

Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first, then
[`AGENTS.md`](./AGENTS.md) for the invariants a change must respect: double-entry, no
deletes of user records, integer money, capture separate from ledger, and docs updated in
the same commit as the behaviour they describe. `make hooks` installs the pre-commit hook
that runs the same checks CI does; CI is the judge either way.

## Not for you if

- You want several people on one ledger. This is one person, one ledger.
- You want bank sync. No credentials, no scraping; Google OAuth is a mail inbox, not a
  bank link.
- You want multi-currency accounts. A foreign currency is a property of one transaction;
  accounts settle in the base currency.
- You want envelope budgets. It answers "can I spend this today", not "Rp 400k left in
  Groceries".

## Docs

[Screens](./docs/screens), [design](./docs/v2-design.md), [schema and API](./docs/v2-api.md),
[endpoints](./docs/endpoints/README.md), [observability](./docs/observability.md),
[linting](./docs/linting.md), [releasing](./docs/releasing.md),
[checking the docs against the code](./docs/alignment.md), and the
[skills](./skills/README.md) an agent should load before touching a subsystem.

## Licence

Source-available, not open source: personal use of an unmodified copy, no redistribution,
no commercial use. See [`LICENSE`](./LICENSE).
