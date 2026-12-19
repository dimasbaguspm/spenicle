# POST /api/notifications/test

**Auth.** **The root credential only** — a session cookie or none. A scoped token is `403 forbidden`.

## Purpose

Queue one test Web Push for every active subscription of every live session, so every device signed in to the account with notifications enabled receives it. The two action triggers (`capture_ready`, `entry_posted`) enqueue through the same outbox when enabled; this route proves the browser subscription, worker delivery and service worker path end to end.

## Upstream

The Send test button on `/manage/notifications`.

## Downstream

`Module.Notifications.SendTest` reads the latest test timestamp for the calling session, lists every active subscription across live sessions, encodes one notification message, and inserts one `notification_outbox` row per subscription. The worker's notification tick claims and sends them within about five seconds.

## Path / query params

None.

## Body

None.

## Response

**202** `{"queued":1}` — the number of outbox rows inserted; two subscribed devices answer `{"queued":2}`.

## Errors

- `401 unauthorized` — no browser session.
- `403 forbidden` — a scoped token reached this root-only route.
- `409 no_subscription` — no live session has an active push subscription; enable a device first.
- `429 rate_limited` — another test reached this session's subscription within the last 30 seconds.
- `500 internal_error` — the outbox write failed.

## Limitations

Test notifications bypass the action preference registry. The two action triggers enqueue one row per active subscription when their preference is enabled and a durable event occurs: a capture reaching `pending` (`capture_ready`, dedupe `capture_ready:<capture_ref>`) and an entry posted directly or by capture approval (`entry_posted`, dedupe `entry_posted:<entry_ref>`; statement imports do not enqueue per row). Each payload carries short lines: capture-ready shows the read amount/merchant or raw text snippet; entry-posted shows amount, payee/note, category and account. Both carry up to two deep-link actions (`Review` + `Draft`, or `View` + `Edit`) that open the app without mutating the ledger; Safari/iOS ignores the action buttons and tap opens the default URL. Delivery is asynchronous and depends on the worker process running; the response only proves the row was queued. The worker retries transient failures with capped exponential backoff up to five attempts and expires rows after 24 hours.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Notifications screen
    participant H as Notifications handler
    participant M as notifications module
    participant DB as SQLite
    participant W as Worker
    participant P as Push provider
    UI->>H: POST /api/notifications/test
    H->>M: SendTest(session)
    M->>DB: latest test + all active subscriptions
    alt none
        M-->>H: ErrNoSubscription
        H-->>UI: 409 no_subscription
    else within 30s
        M-->>H: ErrRateLimited
        H-->>UI: 429 rate_limited
    else allowed
        M->>DB: INSERT notification_outbox rows
        H-->>UI: 202 queued
        W->>DB: claim due rows
        W->>P: POST encrypted Web Push
        W->>DB: mark sent or retry
    end
```
