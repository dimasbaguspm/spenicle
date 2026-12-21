package telemetry

import (
	"context"
	"sync"
	"time"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/metric"
)

// The attribute vocabulary: every signal speaks these keys and nothing else.
const (
	AttrVersion   = "spenicle.version"
	AttrComponent = "spenicle.component"
	AttrRef       = "spenicle.ref"
	AttrJob       = "spenicle.job"
	AttrRows      = "spenicle.rows"
	AttrOutcome   = "spenicle.outcome"
	AttrOperation = "spenicle.operation"
	AttrSource    = "spenicle.entry.source"
	AttrKind      = "spenicle.capture.kind"
	AttrClashKind = "spenicle.clash.kind"
	AttrDatabase  = "spenicle.database"

	AttrMethod = "http.request.method"
	AttrRoute  = "http.route"
	AttrStatus = "http.response.status_code"
)

// Components, jobs and outcomes are closed enums: they are the only bounded
// attribute values the metrics accept.
const (
	ComponentHTTP   = "http"
	ComponentWorker = "worker"
)

const (
	JobRecurring     = "recurring"
	JobArtifacts     = "artifacts"
	JobImports       = "imports"
	JobExports       = "exports"
	JobSweep         = "sweep"
	JobCaptures      = "captures"
	JobMail          = "mail"
	JobNotifications = "notifications"
)

const (
	OutcomeOK        = "ok"
	OutcomeFailed    = "failed"
	OutcomeSkipped   = "skipped"
	OutcomeCaptured  = "captured"
	OutcomeUnchanged = "unchanged"
	OutcomeSent      = "sent"
	OutcomeRetried   = "retried"
	OutcomeExpired   = "expired"
)

const (
	OperationOpen   = "open"
	OperationBegin  = "begin"
	OperationWrite  = "write"
	OperationCommit = "commit"
)

const meterName = "spenicle"

// Latency boundaries in seconds. The SDK's default bounds are the numbers you would write in
// milliseconds — 0, 5, 10, 25 … 10000 — and the instrument records seconds, so every request under
// five seconds lands in one bucket and histogram_quantile answers the same midpoint for every
// route: ten routes with ten different speeds all report a p95 of 4.75 s. These are the same ladder
// in the unit the instrument actually records, so a percentile falls inside a 5–10 ms or 25–50 ms
// band instead of across the whole server.
var latencyBounds = []float64{0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10}

// Byte boundaries for the same reason: the default ladder stops measuring a document once it passes
// ten kilobytes, which is where every export starts.
var byteBounds = []float64{1 << 10, 4 << 10, 16 << 10, 64 << 10, 256 << 10, 1 << 20, 4 << 20, 16 << 20}

const (
	unitRequest    = "{request}"
	unitRun        = "{run}"
	unitItem       = "{item}"
	unitEntry      = "{entry}"
	unitPosting    = "{posting}"
	unitTransition = "{transition}"
	unitRow        = "{row}"
	unitClash      = "{clash}"
	unitRetry      = "{retry}"
	unitMessage    = "{message}"
	unitDelivery   = "{delivery}"
	unitSecond     = "s"
	unitByte       = "By"
)

type instrumentSet struct {
	httpRequests           metric.Int64Counter
	httpDuration           metric.Float64Histogram
	httpInFlight           metric.Int64UpDownCounter
	workerRuns             metric.Int64Counter
	workerItems            metric.Int64Counter
	workerDuration         metric.Float64Histogram
	workerHeartbeat        metric.Float64Gauge
	entries                metric.Int64Counter
	postings               metric.Int64Counter
	captures               metric.Int64Counter
	importRows             metric.Int64Counter
	importClashes          metric.Int64Counter
	mailMessages           metric.Int64Counter
	notificationDeliveries metric.Int64Counter
	exportBytes            metric.Int64Histogram
	sqliteLocked           metric.Int64Counter
}

var (
	instrumentsOnce  sync.Once
	instrumentsValue *instrumentSet
)

func instruments() *instrumentSet {
	instrumentsOnce.Do(func() { instrumentsValue = newInstruments() })

	return instrumentsValue
}

func newInstruments() *instrumentSet {
	meter := otel.Meter(meterName)

	return &instrumentSet{
		httpRequests: mustCounter(meter, "spenicle.http.server.requests", unitRequest,
			"HTTP requests served"),
		httpDuration: mustFloatHistogram(meter, "spenicle.http.server.duration", unitSecond,
			"Wall-clock time to answer an HTTP request", latencyBounds...),
		httpInFlight: mustUpDownCounter(meter, "spenicle.http.server.in_flight", unitRequest,
			"HTTP requests being served right now"),
		workerRuns: mustCounter(meter, "spenicle.worker.runs", unitRun,
			"Worker steps run, by job and outcome"),
		workerItems: mustCounter(meter, "spenicle.worker.items", unitItem,
			"Items a worker step handled, by job and outcome"),
		workerDuration: mustFloatHistogram(meter, "spenicle.worker.run.duration", unitSecond,
			"Wall-clock time one worker step took", latencyBounds...),
		workerHeartbeat: mustFloatGauge(meter, "spenicle.worker.last_run.timestamp", unitSecond,
			"Unix timestamp of the last completed worker run, by database"),
		entries: mustCounter(meter, "spenicle.entries", unitEntry,
			"Ledger entries posted, by source"),
		postings: mustCounter(meter, "spenicle.postings", unitPosting,
			"Ledger postings written, by source"),
		captures: mustCounter(meter, "spenicle.captures.transitions", unitTransition,
			"Capture status transitions, by kind and outcome"),
		importRows: mustCounter(meter, "spenicle.imports.rows", unitRow,
			"Statement rows parsed into a draft"),
		importClashes: mustCounter(meter, "spenicle.imports.clashes", unitClash,
			"Statement rows flagged as a clash, by kind"),
		mailMessages: mustCounter(meter, "spenicle.mail.messages", unitMessage,
			"Mail handled by a poll, by outcome"),
		notificationDeliveries: mustCounter(meter, "spenicle.notifications.delivery", unitDelivery,
			"Web Push deliveries handled by the worker, by outcome"),
		exportBytes: mustIntHistogram(meter, "spenicle.exports.bytes", unitByte,
			"Size of a rendered export document", byteBounds...),
		sqliteLocked: mustCounter(meter, "spenicle.sqlite.locked", unitRetry,
			"SQLite operations that lost the write lock, by operation"),
	}
}

func mustCounter(
	meter metric.Meter,
	name, unit, description string,
) metric.Int64Counter {
	counter, err := meter.Int64Counter(name, metric.WithUnit(unit), metric.WithDescription(description))
	if err != nil {
		otel.Handle(err)
	}

	return counter
}

func mustUpDownCounter(
	meter metric.Meter,
	name, unit, description string,
) metric.Int64UpDownCounter {
	counter, err := meter.Int64UpDownCounter(name, metric.WithUnit(unit), metric.WithDescription(description))
	if err != nil {
		otel.Handle(err)
	}

	return counter
}

func mustFloatGauge(
	meter metric.Meter,
	name, unit, description string,
) metric.Float64Gauge {
	gauge, err := meter.Float64Gauge(name, metric.WithUnit(unit), metric.WithDescription(description))
	if err != nil {
		otel.Handle(err)
	}

	return gauge
}

func mustFloatHistogram(
	meter metric.Meter,
	name, unit, description string,
	bounds ...float64,
) metric.Float64Histogram {
	histogram, err := meter.Float64Histogram(name, metric.WithUnit(unit), metric.WithDescription(description),
		metric.WithExplicitBucketBoundaries(bounds...))
	if err != nil {
		otel.Handle(err)
	}

	return histogram
}

func mustIntHistogram(
	meter metric.Meter,
	name, unit, description string,
	bounds ...float64,
) metric.Int64Histogram {
	histogram, err := meter.Int64Histogram(name, metric.WithUnit(unit), metric.WithDescription(description),
		metric.WithExplicitBucketBoundaries(bounds...))
	if err != nil {
		otel.Handle(err)
	}

	return histogram
}

func HTTPAttributes(method, route string, status int) []attribute.KeyValue {
	return []attribute.KeyValue{
		attribute.String(AttrMethod, method),
		attribute.String(AttrRoute, route),
		attribute.Int(AttrStatus, status),
	}
}

func InFlightAttributes(method, route string) []attribute.KeyValue {
	return []attribute.KeyValue{
		attribute.String(AttrMethod, method),
		attribute.String(AttrRoute, route),
	}
}

func WorkerAttributes(job, outcome string) []attribute.KeyValue {
	return []attribute.KeyValue{
		attribute.String(AttrJob, job),
		attribute.String(AttrOutcome, outcome),
	}
}

func LedgerAttributes(source string) []attribute.KeyValue {
	return []attribute.KeyValue{attribute.String(AttrSource, source)}
}

func CaptureAttributes(kind, outcome string) []attribute.KeyValue {
	return []attribute.KeyValue{
		attribute.String(AttrKind, kind),
		attribute.String(AttrOutcome, outcome),
	}
}

func ImportClashAttributes(kind string) []attribute.KeyValue {
	return []attribute.KeyValue{attribute.String(AttrClashKind, kind)}
}

func SQLiteAttributes(operation string) []attribute.KeyValue {
	return []attribute.KeyValue{attribute.String(AttrOperation, operation)}
}

func RecordHTTPRequest(
	ctx context.Context,
	method, route string,
	status int,
	duration time.Duration,
) {
	set := instruments()
	attrs := metric.WithAttributes(HTTPAttributes(method, route, status)...)

	set.httpRequests.Add(ctx, 1, attrs)
	set.httpDuration.Record(ctx, duration.Seconds(), attrs)
}

func AddHTTPInFlight(ctx context.Context, method, route string, delta int64) {
	attrs := metric.WithAttributes(InFlightAttributes(method, route)...)

	instruments().httpInFlight.Add(ctx, delta, attrs)
}

func RecordWorkerRun(ctx context.Context, job, outcome string, items int64, duration time.Duration) {
	set := instruments()
	attrs := metric.WithAttributes(WorkerAttributes(job, outcome)...)

	set.workerRuns.Add(ctx, 1, attrs)
	set.workerItems.Add(ctx, items, attrs)
	set.workerDuration.Record(ctx, duration.Seconds(), attrs)
}

func RecordWorkerHeartbeat(ctx context.Context, database string, at time.Time) {
	attrs := metric.WithAttributes(attribute.String(AttrDatabase, database))

	instruments().workerHeartbeat.Record(ctx, float64(at.Unix()), attrs)
}

func RecordLedgerPost(ctx context.Context, source string, postings int64) {
	set := instruments()
	attrs := metric.WithAttributes(LedgerAttributes(source)...)

	set.entries.Add(ctx, 1, attrs)
	set.postings.Add(ctx, postings, attrs)
}

func RecordCaptureTransition(ctx context.Context, kind, outcome string) {
	attrs := metric.WithAttributes(CaptureAttributes(kind, outcome)...)

	instruments().captures.Add(ctx, 1, attrs)
}

func RecordImportRows(ctx context.Context, rows int64) {
	instruments().importRows.Add(ctx, rows)
}

func RecordImportClash(ctx context.Context, kind string) {
	attrs := metric.WithAttributes(ImportClashAttributes(kind)...)

	instruments().importClashes.Add(ctx, 1, attrs)
}

// RecordMailMessages counts what one poll did with each mail. `captured`, `skipped` and
// `failed` are stored rows; `unchanged` is a handle the instance already had.
func RecordMailMessages(ctx context.Context, outcome string, count int64) {
	if count == 0 {
		return
	}

	attrs := metric.WithAttributes(attribute.String(AttrOutcome, outcome))

	instruments().mailMessages.Add(ctx, count, attrs)
}

func RecordNotificationDelivery(ctx context.Context, outcome string, count int64) {
	if count == 0 {
		return
	}

	attrs := metric.WithAttributes(attribute.String(AttrOutcome, outcome))

	instruments().notificationDeliveries.Add(ctx, count, attrs)
}

func RecordExportBytes(ctx context.Context, size int64) {
	instruments().exportBytes.Record(ctx, size)
}

func RecordSQLiteLocked(ctx context.Context, operation string) {
	attrs := metric.WithAttributes(SQLiteAttributes(operation)...)

	instruments().sqliteLocked.Add(ctx, 1, attrs)
}
