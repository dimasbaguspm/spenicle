<p align="center">
  <img src="web/public/favicon.svg" width="72" height="72" alt="Spenicle" />
</p>

# Spenicle

[![CI](https://github.com/dimasbaguspm/spenicle/actions/workflows/ci.yml/badge.svg)](https://github.com/dimasbaguspm/spenicle/actions/workflows/ci.yml)
[![release](https://img.shields.io/github/v/release/dimasbaguspm/spenicle)](https://github.com/dimasbaguspm/spenicle/releases)
[![image](https://img.shields.io/badge/ghcr.io-spenicle-2496ED?logo=docker&logoColor=white)](https://github.com/dimasbaguspm/spenicle/pkgs/container/spenicle)
[![go](https://img.shields.io/github/go-mod/go-version/dimasbaguspm/spenicle)](./go.mod)
[![licence](https://img.shields.io/badge/licence-source--available-4b5563)](./LICENSE)

**Capture. Keep. Know.**

Your own spending diary, on your own computer. One container, one file, no subscription, and
nothing leaves your machine.

```bash
docker run -d --name spenicle -p 8080:8080 -v spenicle-data:/data \
  -e APP_SECRET="$(openssl rand -base64 32)" \
  ghcr.io/dimasbaguspm/spenicle:latest
```

Open `http://localhost:8080`. The first start prints a one-time password to the log. Sign in with
it and finish the wizard: your own password, the currency you think in, and one opening account if
you want one.

That is the whole install. No database to run, no queue, no account on anyone's server.

## The idea, in one paragraph

Most expense trackers ask you to sort things while you are paying for them. That is where the two
seconds you had goes, and it is why the app goes quiet for a week and then gets deleted. Spenicle
splits the two jobs. **Capture** is one number: typed, photographed, said out loud, forwarded, or
dropped in as a bank statement. **Organizing** is a queue you clear later, when you feel like it. A
capture is not an entry, and approving one is the only thing that touches your books.

## What that looks like

| Add it in two seconds | Decide when you want to | See the year |
| --- | --- | --- |
| ![The plus in the bottom bar spread into three ways in](./docs/screens/phone-add.webp) | ![One capture: what arrived, what was read from it, and two decisions](./docs/screens/phone-check.webp) | ![A year of money in and out, the biggest day, and the categories](./docs/screens/phone-analytics.webp) |

## What is in it

- **Four ways to save something.** Type it, photograph it, say it, or forward the email. A PDF or a
  CSV statement lands in the same queue. Add a SnapToJSON key under Manage → Receipt reading and the
  reading is automated; without it you type what the receipt says.
- **A real ledger.** Every entry is two or more postings that balance, in its own currency and in
  yours. Balances come from the postings, never from a number someone typed.
- **Nothing is deleted.** A mistake is reversed: a mirror entry cancels it, both stay in the
  history, and the totals stop counting it.
- **Your own accounts, categories and payees**, each with an entries view and an archive. Two rows
  that turned out to be one can be merged, and the history follows.
- **One analytics workspace, seven questions.** Overview, cash flow, spending, income, payees,
  accounts and habits share one date range and account/category/payee/source filter, with a
  compare-with-previous toggle; every report reads live entries and excludes reversal pairs.
- **Three ways to read your entries.** Switch the entries list between a month-grouped list, a
  compact scan view and a card feed; the choice stays on your device while filters stay shareable.
- **A payee can remember where it is.** You save the spot while standing in it, and the entry form
  offers that payee when you are nearby.
- **Recurring bills**, including a total split across occurrences. The worker stages a capture on
  the due day and never posts it.
- **Bank statements, two phase.** Upload the file, review every line, accept or skip, then commit.
  Duplicates are spotted on upload, and replaying a commit posts nothing twice.
- **Rules that suggest.** "Indomaret is groceries" is written once. It never files anything on its
  own.
- **Reconciliation.** Tick off what your bank statement already shows, so the gap between your books
  and reality is a number you can look at.
- **Rates** from the ECB sheet the worker keeps fresh, or a rate you type on the posting. The rate
  an entry was posted with never moves afterwards.
- **Exports.** Everything as one JSON document, or as CSV sheets in a zip.
- **Mail intake** through your own Google OAuth client.
- **Web Push notifications.** Turn notifications on for a browser under `/manage/notifications`,
  see a live preview, send a test notification, and switch on capture-ready and new-entry-posted
  pushes in the palette and language of the device.
- **Two kinds of credential.** A session cookie for your browser, scoped tokens for scripts. A token
  can only do what its scopes allow, and can never mint another token.
- **A journal of every change**, on `/manage/activity`, each line a link to the row it changed.
- **Glance-safe balances.** One eye toggle hides Dashboard assets and account balances without
  hiding category, payee or transaction amounts.
- **English or Bahasa Indonesia**, per device, plus twenty-four palettes (Spenicle, Dracula,
  Catppuccin, Gruvbox, Nord, Solarized, Rosé Pine, Tokyo Night, Kanagawa Wave, Everforest,
  Monokai Pro, Ayu Mirage, Snowfall, Rainfall, Terracotta, Daybreak, Afterglow, Midnight,
  Moonlit, Meadow, Riviera, Cinder, Velvet, Harbor) and eight typography pairs per browser,
  each palette with its own matching app icon. The background can be a different scene from
  the palette: twenty-nine scenes in four styles (Minimalist, Glassy, Organic, Graphic), each
  with its own density, speed and visibility on `/manage/appearance`; typography is its own
  device-local choice at `/manage/font`.

## Compose

```yaml
services:
  spenicle:
    image: ghcr.io/dimasbaguspm/spenicle:latest
    container_name: spenicle
    restart: unless-stopped
    ports: ["8080:8080"]
    volumes: ["spenicle-data:/data"]
    environment:
      APP_SECRET: "paste-a-32-byte-secret"
      APP_TIMEZONE: "Asia/Jakarta" # optional, UTC by default
      # OTEL_EXPORTER_OTLP_ENDPOINT: "https://otel.example.com"

volumes:
  spenicle-data:
```

A named volume gets the right ownership by itself. For a bind mount, hand the directory to the
image's user first: `sudo chown -R 10001:10001 ./data`.

`latest` and `vX.Y.Z` carry the web app and serve it on the API's port. `server` is the same binary
without the web app, `web` puts the app behind nginx for a split deploy, and `cli` is the command
alone. Both processes run under `runsvdir` from `/etc/service`, so `sv restart spenicle-worker`
restarts one without touching the other.

## First start

There is no open mode. A fresh container writes the owner row with a password it generates, and
prints it once, at `warn`, with the owner's ref beside it. From that moment the instance answers
nothing without a credential.

Open `/setup` and finish the wizard: its first field takes the password the boot printed, its
second names you and replaces that password with your own, then the currency, then the opening
balances. Nonzero opening balances post as a balanced entry against `Opening balance`, and the
currency locks for good. If the printed password is lost before you finish, the only way back is a
fresh database, so finish the wizard.

## Environment

Twelve variables: three you might care about, and nine limits you probably will not.

| var | default | meaning |
| --- | --- | --- |
| `APP_SECRET` | **required** | 16 bytes or more. Seals settings and artifacts, and identifies the database |
| `APP_TIMEZONE` | `UTC` | IANA name for every calendar decision. Set once, at the first start |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | OTLP/HTTP collector for spans, metrics and logs |

SnapToJSON is configured in the app under Manage → Receipt reading, not through env vars. The API
key is stored sealed and never returned after saving.

The nine limits are `APP_MAX_BODY_BYTES`, `APP_ARTIFACT_MAX_BYTES`, `APP_IMPORT_MAX_BYTES`,
`APP_ARTIFACT_RETENTION`, `APP_MAIL_RETENTION`, `APP_EXPORT_RETENTION`, `APP_WORKER_INTERVAL`,
`APP_HEALTH_TIMEOUT` and `APP_IMPORT_COMMIT_CHUNK`, each with its default in
[`internal/common/config/config.go`](./internal/common/config/config.go). Every other knob is a
constant in that file.

The password lives in the `users` row, not in the settings blob. The currency lives in `settings`,
chosen once by the wizard.

## Backups

Everything, together:

```bash
docker stop spenicle
tar czf spenicle-$(date +%F).tar.gz -C ./data .
docker start spenicle
```

That is the default `spenicle.db`, every named database under `databases/` (its SQLite file and
its own `artifacts/`, `exports/`, `imports/` and `icons/`), and the default stores beside it.
The process keeps data directories `0700` and database/artifact files `0600`. Restore with the
container stopped, extracting the archive into `./data` with its original owner, and keep **the
`APP_SECRET` value**. Without that secret the sealed settings and the receipt images are
unrecoverable. The ledger itself stays readable in `sqlite3`, so a lost secret costs the documents,
not the books.

## Talking to it from a script

Every screen is the same HTTP API an agent would use. Mint a token in `/manage/access/token/new`,
then:

```bash
# queue a receipt
curl -X POST http://localhost:8080/api/captures \
  -H "Authorization: Bearer spl_..." -F kind=image -F file=@receipt.jpg

# read a month
curl 'http://localhost:8080/api/dashboard?from=2026-02-01&to=2026-02-28' \
  -H "Authorization: Bearer spl_..."
```

A token answers only the routes its scopes cover. The root routes (`/api/tokens`, `/api/password`,
`PATCH /api/settings`) are unreachable with one, so a token can never mint another token.
`/healthz`, `GET /api/bootstrap` and `GET /api/openapi.json` are the public reads; the last
serves the same generated OpenAPI document as [`openapi.json`](./openapi.json), so an agent can
discover the API before it holds a credential.

## Working on it

```bash
mise install          # go, golangci-lint, lefthook, node and pnpm
make dev              # API and worker in one process, SPA on :8080, database in ./data
make dev-web          # SPA with HMR on :5173, proxying /api to :8080
make dev-site         # the landing page on :5173, from site/
make fresh            # stop, delete ./data, rebuild the SPA, boot a fresh instance
```

`make dev` keeps one secret per checkout in `.dev-secret`, so an existing database stays readable
across runs. Go side: `make test`, `make uat` (Gherkin over a real SQLite file, needs Docker),
`make lint`. Web side: `make web-check`. `make hooks` installs the pre-commit hook that runs the
same checks CI does.

Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first, then [`AGENTS.md`](./AGENTS.md) for the invariants
a change has to respect. The design is locked in [`docs/v2-design.md`](./docs/v2-design.md).

## What it is not

- **More than one person.** One household, one shared login. Separate databases keep separate ledgers for that owner, but there are no shared accounts or per-person permissions.
- **Connected to your bank.** No credentials, no scraping. You download the statement and upload it.
- **A phone app, or a sync.** It is a web page your own computer serves.
- **Envelope budgets.** There is no "Rp 400k left in Groceries" and no month-end close.
- **Talking to anyone.** No telemetry, no update check, no account. Point it at a collector or it
  sends nothing at all.

## Where it stands

Development is paused: the product does what it set out to do, and everything below is a promise
rather than a plan.

**Stable**, meaning it will not break without a major version: the `/api` wire shape, the `ref`
identifiers, forwards-only migrations, no deletion of your records, integer money, and one container
with no extra services.

**Not stable**, meaning it may change in any release: the screens, the wording, the
[`planned list`](./docs/endpoints/planned.md), and anything under `internal/` that the API does not
expose.

The full promise is in [`docs/stability.md`](./docs/stability.md).

## Read more

[Design](./docs/v2-design.md) · [schema and API](./docs/v2-api.md) ·
[endpoints](./docs/endpoints/README.md) · [stability](./docs/stability.md) ·
[observability](./docs/observability.md) · [releasing](./docs/releasing.md) ·
[landing page](./site) · [docs checked against the code](./docs/alignment.md).

## Licence

Free to use, not open source. Read the code, run an unchanged copy for yourself. No modification,
no redistribution, no commercial use: that is the [PolyForm Strict License 1.0.0](./LICENSE).
