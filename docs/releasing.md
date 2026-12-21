# Releasing

Two workflows. CI runs on every push and pull request; release runs only when a
tag is pushed. There is no button, no dispatch input, no other path: **a git tag is
the release**.

## CI

`.github/workflows/ci.yml` — five parallel jobs: `build`, `web`, `test`, `uat` and `lint`.

| job | what |
|---|---|
| `build` | `go build ./...` and `make web && go build -tags web ./...` |
| `web` | `make web web-check` — SPA build, precache budget, typecheck, lint, format, size and vitest |
| `test` | `make test` — unit and integration tests, without UAT |
| `uat` | `make uat` — the Gherkin suite with its containerised mocks |
| `lint` | one runner; four steps, one per lint config |

Speed comes from parallelism and caching, not from skipping things: Go module and
build caches are restored by `setup-go`, and a second push to the same ref before the
first finishes cancels the first run. The four lint steps each use their own config
and report separately inside the one job, so a style failure cannot hide a security
finding.

`.github/workflows/security.yml` runs `govulncheck` and production `pnpm audit` on every
pull request and weekly; `.github/dependabot.yml` opens grouped weekly updates for Go,
`web/`, `site/`, GitHub Actions and the Docker base images.

## Release: one command

```bash
git tag -a v0.2.0 -m "v0.2.0"
git push origin v0.2.0
```

That is the whole procedure. The tag must be semver (`vMAJOR.MINOR.PATCH`); any
other tag matching `v*` fails the run before anything is published, so a typo never
becomes a release. The release job calls the same CI workflow first (`workflow_call`),
so a red test, lint or web check stops the image before it is built or pushed.
Annotated tags are preferred because they carry a message and a tagger.

## What a release produces

One artifact: **the container image**, and a GitHub release whose notes are links.

1. **Images** — both published targets from one `docker buildx bake` run
   (`docker-bake.hcl`), so the Dockerfile stages are built once and the extra
   target costs a copy layer, not a rebuild:

   | tag | what runs |
   |---|---|
   | `v0.2.0`, `0.2.0`, `sha-<sha7>`, `latest` | API + worker + the embedded SPA |
   | `server` | API + worker, no SPA bytes |

   `web` (the SPA on nginx) and `cli` (the binary with no supervisor) are still stages of the
   Dockerfile and are built on request — `docker buildx bake --set group.default=web` or
   `docker build --target cli .` — but they are not published per release: four images a tag is four
   pushes for two artifacts almost nobody pulls, and building one from the tag is one command.

   Every tag is multi-arch (`linux/amd64`, `linux/arm64`). Whether the SPA is
   embedded is the `-tags web` build tag, chosen by the image target, never by an
   environment variable a self-hoster could set.

   Both published images are scanned with Trivy (`HIGH,CRITICAL`, unfixed ignored), signed
   keyless with cosign, and published with buildx provenance and SBOM attestations. Base
   images are digest-pinned; Dependabot updates the digests and actions weekly.

2. **GitHub release** — no attached files. The notes carry a table (the published
   tags, digests, platforms, the commit and the version `/healthz` reports) and then every
   commit since the previous tag, each one a **clickable link** to its commit, followed by a
   compare link across the whole range:

   ```markdown
   - [`ef11104`](https://github.com/owner/spenicle/commit/ef111044…) feat: trace every method
   **Full diff:** [v0.1.0...v0.2.0](https://github.com/owner/spenicle/compare/v0.1.0...v0.2.0)
   ```

## Why the images build in minutes

A release used to be a quarter of an hour of `Build and push`, and two things were paying for it.

1. **Nothing was cached.** Every tag rebuilt the Go toolchain, `go mod download`, the pnpm store and
   the `apt-get` layer from zero. `docker-bake.hcl` now pushes and pulls the whole graph through the
   Actions cache (`cache-from`/`cache-to`, `type=gha`, `mode=max`), so a release after the first one
   reuses every layer whose inputs did not change.
2. **Arm64 was compiled under QEMU.** The `gosrc`, `build-api`, `build-spa` and `spa` stages now run
   on `$BUILDPLATFORM` and cross-compile with `GOARCH=$TARGETARCH`; with `CGO_ENABLED=0` the bytes are
   the same and the compiler runs at full speed instead of emulated. Only the per-arch runtime stage
   (`apt-get` for ca-certificates, tzdata and runit) still runs on the target architecture, and the
   cache holds that layer after the first release.

The SPA stage runs `vite build` rather than the package's `build` script: `tsgo` already runs in
`make web-check` on every push, and repeating it inside an image build is a minute of release time for
a fact already known.

## Why no binary assets

A tarball plus a checksum file is a second distribution channel that has to be
built, named, uploaded and trusted separately from the thing people actually run.
The image already contains the binary, is published by the same workflow, and is the
only thing this project ever asks a user to deploy. Keeping one artifact means one
place to look, one digest to pin, and no "Linux binary is 0.2.0 but the image is
0.2.1" drift.

If you want a binary outside Docker, build it from the tag:

```bash
git checkout v0.2.0
CGO_ENABLED=0 go build -trimpath \
  -ldflags "-s -w -X github.com/dimasbaguspm/spenicle/internal/common/config.Version=$(git describe --tags --always)+$(git rev-parse --short=7 HEAD)" \
  -o spenicle .
```

Pin a deployment to the digest, not the tag, when reproducibility matters:

```bash
docker pull ghcr.io/<owner>/spenicle@sha256:<digest from the release notes>
```

## The version string carries the commit

The version compiled into the binary is `<tag>+<sha7>`:

```
v0.2.0+ef11104
```

- `-ldflags "-X github.com/dimasbaguspm/spenicle/internal/common/config.Version=..."` in the
  Dockerfile; the release passes the full `<tag>+<sha7>` string as the `VERSION` build
  arg.
- `/healthz` returns it, plus this process's UTC `started_at`:
  `{"status":"ok","version":"v0.2.0+ef11104","started_at":"2026-04-15T08:00:00Z", ...}`.
- an authenticated operator can read every boot from
  `GET /api/audit?entity_kind=system&action=start`: the journal row carries `service`,
  `version`, `schema_version` and UTC `started_at`, so evidence survives restarts.

Rationale: a semver tag says what you intended to ship, the short hash says what you
actually shipped. Both matter when a container has been running for three months.

Docker tags cannot contain `+`, which is why the image uses `v0.2.0` and
`sha-<sha7>` separately instead of the combined string.

## Versioning policy

- `v0.x.y` while the ledger schema is still moving. Any release may change the schema;
  migrations run on boot, forwards only.
- `v1.0.0` when the ten tables stop changing and the PWA ships.
- Never reuse or move a tag. If a release is broken, tag `v0.1.1` — an existing image
  digest is what people may already be running.

## Before you tag

```bash
cp .env.example .env   # APP_SECRET is required to boot
make lint    # four groups, all must be clean
make test    # unit and integration tests
make uat     # Gherkin suite
docker build -t spenicle:local .
docker run --rm -p 8080:8080 -v spenicle-data:/data -e APP_SECRET="local-test-secret-16" spenicle:local
curl -s localhost:8080/healthz
```

Step-by-step with the patch/minor/major decision table:
[`skills/release`](../skills/release/SKILL.md).

CI runs the same build, test, UAT and lint commands on `main`; a green run on the commit you
are about to tag is the real precondition. Tagging a red commit publishes a red
image under `latest`, so don't.
