# Stability

What "stable" means here, what it does not, and how a break is announced. Development is paused:
this page is the promise that outlives the pause.

## Promised

These will not break without a **major** version. Each one is enforced in the tree, not remembered
by a maintainer.

| promise | how it is held |
| --- | --- |
| Every route under `/api` keeps its method, path, request body and response shape | `uat` asserts whole response bodies against committed snapshots, and `TestSpecMatchesRoutes` keeps `openapi.json` and the route table in step |
| A row is identified by `ref`: 32 lowercase hex, never an integer `id` | `uat/snapshot_compare.go` refuses a body carrying an `id` key, and refuses a ref that is not 32 hex |
| Money on the wire is an integer string in minor units, with an ISO 4217 code beside it | the `validating.Money` tag on every amount, and the snapshot check that money is a string |
| The schema only moves forwards | every change is a new numbered file in `internal/repository/sqlite/migrations`; a version this build does not embed is refused at boot with `ErrUnsupportedSchema`, so a downgrade cannot half-read a newer file |
| Your records are never deleted | entries are reversed, captures rejected, accounts archived, and the UAT suite asserts the original row survives each one |
| One container, no extra services; one SQLite file for the default database | the image runs `spenicle http` and `spenicle worker` under runit; optional named databases are additional SQLite files under `./data/databases/<name>/`, never an external service, queue or sidecar |
| The journal keeps the credential and the change | every state change appends an `audit_log` row in the same transaction, through `sqlite.appendAudit` |

A change that breaks one of those gets `feat!:` or `fix!:`, a `BREAKING CHANGE:` footer, and the
next major tag. The release notes are generated from the commits, so the reason travels with the
tag.

## Not promised

Anything a self-hoster cannot observe from the wire:

- the screens, their layout and their wording, in either language
- component names, file layout, and everything under `internal/` the API does not expose
- the order of keys inside a JSON object, and the exact text of a log line
- `openapi.json` field ordering and descriptions
- the items in [`docs/endpoints/planned.md`](./endpoints/planned.md): a planned feature may land in a
  minor, change shape while it is being built, or never land
- performance numbers, bundle sizes, and which container tags exist beyond `latest` and `server`

## How a break is announced

1. The commit carries `!` and a `BREAKING CHANGE:` line.
2. The tag moves the major.
3. The generated release notes list every commit since the previous tag as a link, so the breaking
   one is visible without reading the diff.

There is no deprecation window, because there is nobody to coordinate with: one operator, one
instance, and a backup recipe in the [README](../README.md#backups).

## What to do before upgrading

Stop the container, copy the entire data directory (`spenicle.db`, `databases/`, `artifacts/`,
`exports/`, `imports/`, `icons/`), keep a copy of `APP_SECRET`, then start the new image. Migrations
run on boot. A downgrade is not supported: the older build refuses a schema it does not know rather
than guessing.
