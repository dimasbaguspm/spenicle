# Observability

Three signals, one vocabulary, no per-request guesswork. This page explains the wiring, the
names, and how a log line finds its span. The rules that bind a change live in
[`AGENTS.md`](../AGENTS.md#observability); this is the how.

## Wiring

`OTEL_EXPORTER_OTLP_ENDPOINT` is the only switch. Empty means every signal is a no-op, so
development needs no collector. A port in the URL wins; without one `https://` keeps 443 and
`http://` keeps the collector's 4318. Write the port when the collector listens on 4318, and
`http://` on purpose.

```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 ./spenicle http
```

Each command names itself in its own entry point before the graph is built:
`cmd/http/http.go`, `cmd/worker/worker.go`, and `cmd/root.go` for the hidden `all`.

| command | `service.name` | `spenicle.component` |
| --- | --- | --- |
| `spenicle http` | `spenicle-http` | `http` |
| `spenicle worker` | `spenicle-worker` | `worker` |
| `spenicle all` (local only) | `spenicle` | `http` |

Each command calls `telemetry.SetIdentity(serviceName, version, component)` before
`config.Start`; that is what makes `service.name` the tracer name and what
`StartSpan` stamps on every span as `spenicle.version` + `spenicle.component`, so no
call site repeats them. `config.Start` receives the name but does not set the identity.

`telemetry.Setup` then builds one `TracerProvider` and one `MeterProvider` over OTLP/HTTP,
installs both globally, starts the Go runtime instruments (`otelruntime`) and returns the
shutdown that `config.Process.Close` flushes with `context.WithoutCancel` — the signal that
stops the process has already cancelled the root context, and without this the last batch is
lost.

## Signals

### Traces

One span per boundary method, named `<Layer>.<Receiver>.<Method>`:
`Handler.Entries.List` → `Module.Ledger.List` → `Repository.Sqlite.ListEntries` →
`Repository.Sqlite.postingsByEntryIDs`. Validation, formatting and other pure functions open
none. Outgoing vendor calls (ECB, SnapToJSON, OpenAI) are wrapped in
`otelhttp.NewTransport`, so each is its own child span with the vendor's real status.

A handler that does real work on both sides of the module call splits it, because a request whose
child spans cover 0.4 ms of 10 s cannot be read: `Handler.Captures.Create` reads its body under
`Handler.Captures.Read` (and `Handler.Captures.ReadForm` for the multipart half: parse, copy,
sha256) and writes its answer under `Handler.Captures.Respond` (the suggestion, the envelope, the
bytes), so the time left directly in the handler is small by construction and the trace says which
half owns it.

The HTTP entry span belongs to `httpx.Observe`: it names the request with the router's
**pattern** (`GET /api/entries/{ref}` never the raw path), sets `http.request.method`,
`http.route`, `http.response.status_code`, and marks a 5xx with `codes.Error`.

`http` and `worker` are separate processes, and one trace crosses them by the queue: the request
span injects itself as the W3C `traceparent` header, `POST /api/exports` and `POST /api/imports`
keep that string on the job row (`exports.trace_parent`, `import_batches.trace_parent`), and the
worker extracts it before it starts a span for that job, so `Worker.Exports.Render` and
`Worker.Imports.DropDraft` are children of the request that queued the work instead of new roots.
An inbound `traceparent` is extracted the same way, so an upstream trace continues into this
process. A span this table does not name, such as `Worker.Recurring.Run`, is still a root: nothing
queues it.

### Metrics

All prefixed `spenicle.`, dotted lowercase, the unit in the instrument option and never in the
name. Attributes are bounded enums only — a ref, a name or an amount in an attribute is a
defect.

| instrument | kind | unit | attributes |
| --- | --- | --- | --- |
| `spenicle.http.server.requests` | counter | `{request}` | `http.request.method`, `http.route`, `http.response.status_code` |
| `spenicle.http.server.duration` | histogram | `s` | same three |
| `spenicle.http.server.in_flight` | updowncounter | `{request}` | `http.request.method`, `http.route` |
| `spenicle.worker.runs` | counter | `{run}` | `spenicle.job`, `spenicle.outcome` |
| `spenicle.worker.items` | counter | `{item}` | `spenicle.job`, `spenicle.outcome` |
| `spenicle.worker.run.duration` | histogram | `s` | `spenicle.job`, `spenicle.outcome` |
| `spenicle.worker.last_run.timestamp` | gauge | `s` | `spenicle.database` |
| `spenicle.entries` | counter | `{entry}` | `spenicle.entry.source` |
| `spenicle.postings` | counter | `{posting}` | `spenicle.entry.source` |
| `spenicle.captures.transitions` | counter | `{transition}` | `spenicle.capture.kind`, `spenicle.outcome` |
| `spenicle.imports.rows` | counter | `{row}` | — |
| `spenicle.imports.clashes` | counter | `{clash}` | `spenicle.clash.kind` |
| `spenicle.mail.messages` | counter | `{message}` | `spenicle.outcome` |
| `spenicle.notifications.delivery` | counter | `{delivery}` | `spenicle.outcome` |
| `spenicle.exports.bytes` | histogram | `By` | — |
| `spenicle.sqlite.locked` | counter | `{retry}` | `spenicle.operation` |

`spenicle.job` is one of `recurring|artifacts|captures|imports|exports|sweep|mail|notifications`;
`spenicle.outcome` is `ok|failed|skipped` for a worker step, the resulting status for a
capture transition, `captured|skipped|failed|unchanged` for `spenicle.mail.messages`
(one mail a poll stored, or one handle it already had), and `sent|retried|failed|expired`
for `spenicle.notifications.delivery` (one outbox delivery handled by the worker). `spenicle.operation` is `open|begin|write|commit`: the SQLite step that
lost the write lock. Plus `otelruntime`, which publishes the Go runtime metrics under its own
`runtime.` namespace.

The instrument set is created once, lazily, against the provider `Setup` installed
(`internal/common/otel/metrics.go`). A test asserts the attribute mapping functions, not the
exporter.

**Bucket boundaries are explicit, and they are in the unit the instrument records.** The SDK's
default ladder is the numbers you would write in milliseconds — `0, 5, 10, 25 … 10000` — while
`spenicle.http.server.duration` records seconds. Left alone, every request under five seconds
falls into one bucket and `histogram_quantile` returns that bucket's midpoint for every route:
ten routes with ten different speeds all report the same p95, and an SLO built on it measures the
bucket, not the server. The two duration histograms therefore carry the same ladder in seconds
(`5ms … 10s`, `latencyBounds`) and `spenicle.exports.bytes` carries byte bounds up to 16 MiB
(`byteBounds`). Adding an instrument means choosing boundaries for its unit; a test
(`buckets_internal_test.go`) collects the instruments and fails when they drift.

### Logs

One logger, `internal/common/logging`, levels fixed (no knob): `Debug` hot-loop detail, `Info`
branch outcomes and lifecycle, `Warn` degraded-but-recovered, `Error` only when a request
returns 5xx or work is dropped.

With `OTEL_EXPORTER_OTLP_ENDPOINT` set, `internal/common/logging` fans every record out to stdout
**and** to the collector (`/v1/logs`, OTel log SDK, batch processor, shut down with the rest), and
`otelslog` attaches the trace and span ids from the context, so one line is joinable to its span
without pasting a request id. The logger is built after `telemetry.Setup`, which is what tells it
whether a collector exists; on a laptop the fan-out is the JSON handler alone.

The endpoint takes any `host:port`, or a URL whose scheme decides the port: `https://collector` is
443 (a proxy in front of the collector usually answers there), `http://collector` is the
collector's 4318. A path is trimmed to its host.

```go
logger := logging.New(telemetry.ComponentHTTP)
// or wrap an existing *slog.Logger:
logger = logging.From(myLogger, telemetry.ComponentHTTP)

logger.Info(ctx, "listening", slog.String("addr", addr))
```

Every record carries `component`, then `trace_id` and `span_id` when the context holds a valid
span, then the caller's attributes — emitted through `LogAttrs`, so keys stay typed and
consistent.

## The dashboard

[`config/grafana/observability.json`](../config/grafana/observability.json) is the provisioned
dashboard, built to the RED standard: every panel answers **R**ate, **E**rrors or **D**uration
for one dimension, with the saturation and domain panels beside them. It expects two
datasources, selected with the `datasource` (Prometheus) and `traces` (Tempo) variables.
Every panel carries an explicit no-data fallback in `fieldConfig.defaults.noValue` —
`No requests` on the HTTP rate, error and latency panels, `No data` on the stat, table,
worker and domain panels — so an idle window reads as a stated empty state instead of a
blank box, and a RED panel that is dark is never mistaken for a broken query.

```bash
# a collector that fans OTLP out to Prometheus and Tempo, then a dashboard import:
curl -s http://localhost:3000/api/dashboards/db \
  -H 'content-type: application/json' \
  -d "{\"dashboard\": $(cat config/grafana/observability.json), \"overwrite\": true}"
```

### Panels and their PromQL

| row | panel | PromQL |
| --- | --- | --- |
| RED — availability | Availability now (stat, `percent`, green ≥ 99, amber ≥ 95) | `100 * sum(rate(spenicle_http_server_requests_total{http_response_status_code!~"5.."}[5m])) / sum(rate(spenicle_http_server_requests_total[5m]))` |
| | Success ratio (timeseries) | same expression, range |
| | Request rate by route (`reqps`) | `sum by (http_route) (rate(spenicle_http_server_requests_total[5m]))` |
| | Error rate (5xx) by route (`percent`) | `100 * sum by (http_route) (rate(spenicle_http_server_requests_total{http_response_status_code=~"5.."}[5m])) / sum by (http_route) (rate(spenicle_http_server_requests_total[5m]))` |
| | Client error rate (4xx) by route (`percent`) | the same with `4..` |
| | Latency quantiles by route (`s`, p50/p90/p95/p99) | `histogram_quantile(0.95, sum by (le, http_route) (rate(spenicle_http_server_duration_seconds_bucket[5m])))` (and `0.50`, `0.90`, `0.99`) |
| | Average latency by route (`s`) | `sum by (http_route) (rate(spenicle_http_server_duration_seconds_sum[5m])) / sum by (http_route) (rate(spenicle_http_server_duration_seconds_count[5m]))` |
| Every route in one glance | Routes: rate, errors, latency (table) | four instant queries: the rate, the 5xx ratio, the average and the p95 above, then `merge` → `organize` (rename `Value #A…D`, `http_route` → `route`) → `sortBy` `error %` descending |
| Saturation | In-flight requests | `sum by (http_route) (spenicle_http_server_in_flight)` |
| | SQLite lock retries | `sum by (spenicle_operation) (rate(spenicle_sqlite_locked_total[5m]))` |
| Worker | Runs by job and outcome | `sum by (spenicle_job, spenicle_outcome) (rate(spenicle_worker_runs_total[5m]))` |
| | Items by job | `sum by (spenicle_job) (rate(spenicle_worker_items_total[5m]))` |
| | Run duration p95 (`s`) | `histogram_quantile(0.95, sum by (le, spenicle_job) (rate(spenicle_worker_run_duration_seconds_bucket[5m])))` |
| | Heartbeat age (stat, `s`) | `time() - max by (spenicle_database) (spenicle_worker_last_run_timestamp_seconds)` |
| Domain | Ledger entries by source | `sum by (spenicle_entry_source) (rate(spenicle_entries_total[5m]))` |
| | Captures by outcome | `sum by (spenicle_capture_kind, spenicle_outcome) (rate(spenicle_captures_transitions_total[5m]))` |
| | Import rows and clashes | `sum(rate(spenicle_imports_rows_total[5m]))` and `sum by (spenicle_clash_kind) (rate(spenicle_imports_clashes_total[5m]))` |
| | Mail by outcome | `sum by (spenicle_outcome) (increase(spenicle_mail_messages_total[$__range]))` |
| | Mail poll success and duration | `sum by (spenicle_outcome) (rate(spenicle_worker_runs_total{spenicle_job="mail"}[5m]))` and `histogram_quantile(0.95, sum by (le) (rate(spenicle_worker_run_duration_seconds_bucket{spenicle_job="mail"}[5m])))` |
| | Notification deliveries by outcome | `sum by (spenicle_outcome) (increase(spenicle_notifications_delivery_total[$__range]))` |
| | Export document size p95 (`bytes`) | `histogram_quantile(0.95, sum by (le) (rate(spenicle_exports_bytes_bucket[5m])))` |
| Traces | Top spans by duration (Tempo table) | TraceQL `{ }`, limit 20 |

The route dimension is the **`http_route`** label — the router's pattern
(`GET /api/entries/{ref}`), never the raw path — and it is the only per-route dimension any
panel groups by. The status dimension is `http_response_status_code`, the worker's are
`spenicle_job` and `spenicle_outcome`.

The panels query Prometheus names the OTLP exporter derives: dots become underscores, a
counter gains `_total`, a histogram gains `_bucket`/`_sum`/`_count`, and the unit suffix is
appended once — `spenicle.http.server.duration` with unit `s` is
`spenicle_http_server_duration_seconds_bucket`, and `spenicle.exports.bytes` with unit `By`
is `spenicle_exports_bytes_bucket` (the `_bytes` suffix is not doubled). Labels follow the
same rule: `spenicle.job` is `spenicle_job`.

### Alert rules

[`config/prometheus/alerts.yml`](../config/prometheus/alerts.yml) is a Prometheus rule file for
the one-writer model. Load it with `rule_files:` in the collector that scrapes the app. The
counter moves only when SQLite reports `SQLITE_BUSY` or `SQLITE_LOCKED` after `busy_timeout`,
so short waits absorbed by the driver do not page anyone.

| alert | expression | for | severity |
| --- | --- | --- | --- |
| `SpenicleSQLiteLockContention` | `sum by (spenicle_operation) (rate(spenicle_sqlite_locked_total[5m])) > 0.05` | `10m` | warning |
| `SpenicleSQLiteLockContentionHigh` | same with `> 0.5` | `5m` | critical |

`spenicle_operation` is bounded to `open|begin|write|commit`, so an alert names the step that
lost the write lock without carrying a ref or an unbounded label. Both alerts are per
operation; sustained contention means the `http` and `worker` processes are competing for the
one SQLite writer.

The heartbeat panel reads `spenicle_worker_last_run_timestamp_seconds`, the gauge the worker
records after storing `worker_last_run_at`; its `spenicle_database` label keeps one series per
named database. The durable source is the same `worker_last_run_at` row, reported by
`GET /api/bootstrap`. The same endpoint reports this process's `version` and `started_at`, and
`GET /api/audit?entity_kind=system&action=start` holds one durable row per boot, which is how an
operator identifies the build and start of an earlier process.

## Joining a log line to its span

`trace_id` on the record **is** the `trace_id` in Tempo. Copy it into the trace search:

1. A request answers `500` and logs `request failed` with `component=http trace_id=… span_id=…`.
2. Paste `trace_id` into the Tempo explore query `{ traceId = "…" }`.
3. The span the record names (`span_id`) is highlighted; its siblings are the module and
   repository calls that answered.

That is the whole story: no per-request ID, no second correlation column.
