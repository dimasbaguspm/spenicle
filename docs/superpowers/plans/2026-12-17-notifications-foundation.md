# Notifications Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver working Web Push plumbing for the PWA with per-device subscriptions, an empty-by-default action preference registry, an outbox, a test notification, and a settings screen showing “Soon” for actions.

**Architecture:** HTTP registers browser push subscriptions and enqueues test deliveries into SQLite; the worker claims outbox rows and sends RFC 8291/8292 Web Push; a custom Workbox service worker receives pushes. No feature triggers or seeded action kinds.

**Tech Stack:** Go 1.26 stdlib crypto/http, SQLite, OpenTelemetry, React 19 + TanStack Query/Router, Vite PWA (`injectManifest`), Workbox.

**Spec:** `docs/superpowers/specs/2026-12-17-notifications-foundation-design.md`

## Global Constraints

- Root-only routes: session cookie only; no token scope.
- No new environment variables; VAPID key sealed in `settings`.
- No seeded action kinds; production registry empty; no capture/spend/report integration.
- Refs only; money rules unaffected; audit preference/subscription state changes.
- Docs/OpenAPI/generated types updated in same commit; tests table-driven; 4 lint groups 0 issues.

## Review Focus

- Subscription endpoint SSRF or malformed P-256/auth data must be refused (`422`).
- Duplicate register/sign-out/password-change must not leave live subscriptions.
- Test push rate limit and no-subscription refusal must be stable across retries.
- Push provider 404/410 revokes only that subscription; 429/5xx retries with cap; expired rows never send.
- Service worker click opens only same-origin paths and update prompt still works after switching to injectManifest.

## Tasks

### Task 1: Push protocol package
**Files:** create `internal/repository/push/{push,encrypt,vapid}.go`, tests.
**Produces:** `KeyPair`, `NewKeyPair`, `KeyPairFromPrivate`, `Private`, `Public`, `Sender`, `Client.Send`, `ValidateSubscription`.
- [ ] Test VAPID header signature verifies with public key and endpoint origin aud; encrypt/decrypt round-trip with receiver key; invalid subscription refused; HTTP status classification.
- [ ] Implement stdlib HKDF/ECDH/AES-GCM/VAPID JWT and HTTP client with otelhttp; run `go test ./internal/repository/push`.

### Task 2: Storage, entities, audit
**Files:** create migration `0008_notifications.sql`, `store_notifications.go`, tests; modify entities/constants/validating/repository interfaces.
**Produces:** `entity.PushSubscription`, `NotificationPreference`, `NotificationDelivery`, `NotificationMessage`; `repository.Notifications`; store upsert/revoke/list/preferences/outbox claim/mark/prune; session revoke cascades.
- [ ] Write store tests for upsert/reactivate, cascade revoke, preference audit/no seed, outbox dedupe/claim/retry/expire/purge; update migration version constant to 8.
- [ ] Implement migration/entities/store; run `go test ./internal/repository/sqlite ./internal/entity ./internal/common/validating`.

### Task 3: Notifications module + deliverer
**Files:** create `internal/module/notifications/{notifications,service,deliver}.go`, tests.
**Produces:** `Service` (`State`, `SetPreference`, `RegisterSubscription`, `RevokeSubscription`, `SendTest`), `Deliverer.Run`, `EnsureVAPID`, error sentinels, action registry injection.
- [ ] Tests: empty production registry, injected registry toggle, validation/upsert/revoke, rate limit, no subscription conflict, delivery success/gone/retry/final failure/expiry.
- [ ] Implement; run module tests.

### Task 4: Wiring, handlers, routes, worker
**Files:** modify `cmd/http/deps.go`, `cmd/http/handlers/{deps,notifications}.go`, routes root, classify errors; `internal/common/config/process.go`; `cmd/worker/{deps,handler}.go`, `cmd/worker/handlers/{worker,notifications}.go`; telemetry metrics/jobs; UAT graph.
**Produces:** VAPID key in `Process`; five root routes; worker 20s delivery tick + hourly prune; metric/job names.
- [ ] Handler tests for validation/status codes; worker tests for tick. Implement and run `go test ./cmd/... ./internal/...`.

### Task 5: PWA + frontend screen
**Files:** modify `web/vite.config.ts`, add `web/src/sw.ts`, icons in `web/public`; add API `web/src/api/notifications.ts`, hooks `use-notifications.ts`, route `settings-notifications.tsx`, module `web/src/modules/notifications/*`, router/routes constant/settings index/i18n en+id/error codes; tests.
**Produces:** `/settings/notifications` screen with device enable/disable, Soon action panel, test button; SW push/click/subscription-change; install icons.
- [ ] Add web tests for permission/subscription helpers and screen placeholder; run `make web-check` and `make web`.

### Task 6: Docs, generated API, UAT and verification
**Files:** endpoint pages + README index, `openapi.json`, `web/src/types/generated/openapi.ts`, `AGENTS.md`, product deck page/index, `docs/v2-api.md`, `docs/observability.md`, `docs/alignment.md`, UAT features/snapshots if accepted.
- [ ] `make openapi && make web-types`; add UAT route features and snapshots; run `make lint`, `make test`, `make uat`, `make web-check`.
- [ ] Commit on branch; run local app and show `/settings/notifications` in browser.
