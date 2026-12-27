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

A private spending diary for one person. Log what you spend in seconds, sort it later, and keep it
all on your own computer.

- Free for your own use
- One small app, one backup file
- No account, no tracking
- Works with Your Agent
- Code you can read

<p align="center">
  <img src="site/og-image.png" alt="Spenicle dashboard showing the month summary, six-month trend and review queue." width="820" />
</p>

## Set it up

One command:

```bash
docker run -d --name spenicle -p 8080:8080 -v spenicle-data:/data \
  -e APP_SECRET="$(openssl rand -base64 32)" \
  ghcr.io/dimasbaguspm/spenicle:latest
```

Open `http://localhost:8080`. The first start prints a one-time password to the log. Sign in with
it and finish the wizard: your own password, the currency you think in, and one opening account if
you want one.

That is the whole install. One small app on your computer. No database to run, no queue, no account
on anyone's server.

## How it works

1. **Note it.** Type it, take a photo, say it, or forward an email. Bank statement files and
   repeating bills wait in the same inbox.
2. **Check it.** Nothing is saved to your records until you say yes.
3. **Know.** See where your money went and what is left.

Most expense trackers ask you to sort things while you are paying for them. That is where the two
seconds you had goes, and it is why the app goes quiet for a week and then gets deleted. Spenicle
splits the two jobs. A capture is not an entry, and approving one is the only thing that touches
your books. Every entry is written on both sides, so your records stay balanced.

## App previews

| | |
| --- | --- |
| ![Your month at a glance](./site/src/assets/previews/dashboard.webp) <br/> *Your month at a glance* | ![Every expense in one calm list](./site/src/assets/previews/entries.webp) <br/> *Every expense in one calm list* |
| ![Save now, sort it out later](./site/src/assets/previews/captures.webp) <br/> *Save now, sort it out later* | ![See where the money went](./site/src/assets/previews/analytics.webp) <br/> *See where the money went* |
| ![Make it feel like yours](./site/src/assets/previews/appearance.webp) <br/> *Make it feel like yours* | ![Same app, lighter look](./site/src/assets/previews/dashboard-daybreak.webp) <br/> *Same app, lighter look* |
| ![Fits in your hand too](./site/src/assets/previews/dashboard-mobile.webp) <br/> *Fits in your hand too* | ![Dark, bright, or retro](./site/src/assets/previews/analytics-dracula.webp) <br/> *Dark, bright, or retro* |

## Make it feel like yours

Pick colours, a font and a background. It is the same look you get in the app.

- **24 colour themes**, 8 font pairs and 29 backgrounds.
- **4 background styles**, with detail, speed and strength saved on this device for each background.
- **English or Bahasa Indonesia**, chosen from the language dropdown and kept per device.
- The default is **Spenicle + Jakarta + Embers**: warm paper and cherry, with one of the app's own
  atmosphere scenes behind it.

Open `/manage/appearance` for the look and `/manage/font` for typography. Colours change the whole
page. Fonts change headings, text and numbers. The background stays behind everything.

## Features

- **Entries.** Every payment is written down on both sides, so your records stay balanced. Split one
  payment across categories and watch the running balance update. Switch between List and Compact
  views, search and filter, or fix a mistake by reversing it instead of deleting history.
- **Analytics.** Seven clear reports for the same date range: Overview, Cash flow, Spending, Income,
  Payees, Accounts and Habits. Compare two periods, switch between bars and lines, and focus on one
  account, category or person.
- **Save and review.** Four quick ways to add something. Nothing enters your records until you
  approve it. Type it, take a photo, say it, or forward an email. Bank statement files and repeating
  bills wait in the same inbox. Check the inbox, fix the details, and turn it into one balanced entry.
- **Email and receipts.** Receipts in your email can come to you instead of the other way around.
  Connect a Google mailbox, choose senders or subjects to watch, and read matching mail in one
  inbox. Turn a message into a draft. Optional receipt reading, with your own SnapToJSON,
  OpenAI, OpenRouter or OpenCode Go key, fills in the details from a photo or document.
- **Bank files, exports and rates.** Bring in a bank statement file. Review every line, skip
  duplicates, and pick up where you left off if something interrupts you. Export everything as one
  JSON document or CSV sheets in a zip. Check exchange rates, convert currencies, and keep the
  original rate on each foreign payment.
- **Accounts and repeating bills.** Cash, cards, categories, people and subcategories in one place.
  Rules learn from what you approve. Repeating bills can pause or be split across payments. Keep
  separate books under one password.
- **Your Agent and keys.** Use Spenicle from Your Agent or a script, not just the app. Give Your
  Agent or each tool its own limited key and choose what it can do. The API guide is public at
  `/api/openapi.json`; open [`site/api.html`](./site/api.html) for the browsable docs. See every
  signed-in device, sign one out, or change your password. Every change is saved in the history log.
- **Notifications.** Gentle reminders on your phone or computer. Get a ping when something is ready
  to review or when a new entry is saved. Off by default. Turn it on for each device and send a test
  first.
- **Small things.** English and Bahasa Indonesia, 24 colour themes, 8 font pairs and 29 backgrounds.
  Install it like an app, use quick search, and hide dashboard amounts with one tap.

## Why it stands apart

| | Most apps | With Spenicle |
| --- | --- | --- |
| **Save first, sort later** | Ask for a category, account and person before they will save anything. | Take the photo, sentence, email or statement line first. Sort it out later. |
| **Built like a real ledger** | A simple list that can drift when you move money between accounts or fix a mistake. | Every entry has two matching sides. Fixing something adds a correction instead of erasing history. |
| **One app, one backup** | Need a database, a queue and extra services to look after. | One small app runs everything. Back up one folder and one secret key. |
| **Made for one person** | Add members, roles and shared workspaces for a personal budget. | One owner and one set of books. Device sign-ins, limited keys and change history are still there. |
| **Email and paper are welcome** | You type every line by hand. | Email watching, receipt reading, bank statement files, dictation and repeating bills feed one inbox. |
| **Ready for Your Agent from day one** | No API, or one master key that can do everything. | Give Your Agent its own limited key, read the public API guide, and see every move in the history log. |
| **Clear about the licence** | Call themselves open source without a plain answer about what you may do with the code. | PolyForm Strict 1.0.0. Read it and run it for yourself. It is not OSI open source, and we say so. |

## Good to know

- **Android and iPhone.** Open it in your phone's browser, or add it to your home screen and use it
  like a regular app. It is the same web page your own computer serves, not a separate store app or
  cloud sync.
- **How it runs.** One small app on your computer. No extra servers to manage. One container runs
  the web app and its worker against one SQLite file, and its healthcheck probes `/healthz`.
- **One command.** Start with Docker, keep one folder, and get a first-run password. Keep the data
  folder and `APP_SECRET` together when you back up.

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

Open `/setup` and finish the wizard: its first field takes the password the boot printed, its second
names you and replaces that password with your own, then the currency, then the opening balances.
Nonzero opening balances post as a balanced entry against `Opening balance`, and the currency locks
for good. If the printed password is lost before you finish, the only way back is a fresh database,
so finish the wizard.

## Environment

Thirteen variables: four you might care about, and nine limits you probably will not.

| var | default | meaning |
| --- | --- | --- |
| `APP_SECRET` | **required** | 16 bytes or more. Seals settings and artifacts, and identifies the database |
| `APP_TIMEZONE` | `UTC` | IANA name for every calendar decision. Set once, at the first start |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | OTLP/HTTP collector for spans, metrics and logs |
| `APP_TRUSTED_PROXIES` | unset | comma-separated proxy CIDRs whose `X-Forwarded-For` is trusted for client-IP rate limits |

Built-in assistant and Receipt reading is configured in the app under Manage → Receipt reading, not through env vars.
You can save several provider keys (SnapToJSON, OpenAI, OpenRouter, OpenCode Go) and pick which one
is active. SnapToJSON also stores the receipt schema ID alongside its key. Keys are stored sealed
and never returned after saving.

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

Every screen is the same HTTP API Your Agent can use. Mint a token in `/manage/access/token/new`,
choose its scopes, then:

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
serves the same generated OpenAPI document as [`openapi.json`](./openapi.json), so Your Agent can
discover the API before it holds a credential. The API page at [`site/api.html`](./site/api.html)
ships that schema in a Swagger UI panel and lets you point requests at your instance.

## Working on it

```bash
mise install          # go, golangci-lint, lefthook, node and pnpm
make dev              # API and worker in one process, SPA on :8080, database in ./data
make dev-web          # SPA with HMR on :5173, proxying /api to :8080
make dev-site         # the landing page on :5173, from site/
make site-check       # site unit tests plus production build
make fresh            # stop, delete ./data, rebuild the SPA, boot a fresh instance
```

`make dev` keeps one secret per checkout in `.dev-secret`, so an existing database stays readable
across runs. Go side: `make test`, `make uat` (Gherkin over a real SQLite file, needs Docker),
`make lint`. Web side: `make web-check`. Site side: `make site-check` and `make site`. `make hooks`
installs the pre-commit hook that runs the same checks CI does.

Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first, then [`AGENTS.md`](./AGENTS.md) for the invariants
a change has to respect. The design is locked in [`docs/v2-design.md`](./docs/v2-design.md).

## What it is not

- **More than one person.** One owner and one set of books. Separate databases keep separate
  ledgers under one password, but there are no shared accounts or per-person permissions.
- **Connected to your bank.** No credentials, no scraping. You download the statement and upload it.
- **A native phone app or a sync.** Open it in your phone's browser, or add it to your home screen
  and use it like a regular app. It is still the web page your own computer serves, and there is no
  cloud sync.
- **Envelope budgets or a month-end close.** Monthly category limits live under Manage → Budgets
  with spent and left derived from entries and a dashboard tile; there is no rollover, no weekly
  period, no envelope account and no close that freezes a month.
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

[Landing page](https://dimasbaguspm.github.io/spenicle/) · [API docs](./site/api.html) ·
[site source](./site) · [design](./docs/v2-design.md) · [schema and API](./docs/v2-api.md) ·
[endpoints](./docs/endpoints/README.md) · [stability](./docs/stability.md) ·
[observability](./docs/observability.md) · [releasing](./docs/releasing.md) ·
[docs checked against the code](./docs/alignment.md).

## Terms in plain words

- **Use it for yourself.** You can read the code and run an unchanged copy on your own computer. You
  are in charge of keeping it safe and deciding who can open it.
- **Keep your backup and secret key together.** When you back up, copy your data folder and your
  secret key (`APP_SECRET`) together. Without the key, saved receipts and exports cannot be opened.
- **Do not change or share the code.** You cannot change the code, share it, sell it, or use it for
  a business. That is what the PolyForm Strict licence says.
- **No warranty.** It is provided as it is. If something goes wrong, there is no promise of support
  or recovery.
- **Optional outside services.** Google sign-in, receipt reading, exchange rates and email watching
  are off unless you turn them on. Their own rules apply too.

You can read and run the code, but it is not open source. The full licence is the
[PolyForm Strict License 1.0.0](./LICENSE).
