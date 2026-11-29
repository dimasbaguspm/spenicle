// Package telemetry (internal/common/otel) wires OpenTelemetry. Absent an
// endpoint it stays a no-op, so development needs no collector.
//
// The package is named telemetry rather than otel because it imports the
// go.opentelemetry.io/otel packages, and a package that shadows the name of its
// own dependency is a papercut on every file that touches it.
package telemetry

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"strings"
	"sync/atomic"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/runtime"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/exporters/otlp/otlplog/otlploghttp"
	"go.opentelemetry.io/otel/exporters/otlp/otlpmetric/otlpmetrichttp"
	"go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracehttp"
	"go.opentelemetry.io/otel/propagation"
	sdklog "go.opentelemetry.io/otel/sdk/log"
	"go.opentelemetry.io/otel/sdk/metric"
	"go.opentelemetry.io/otel/sdk/resource"
	"go.opentelemetry.io/otel/sdk/trace"
	oteltrace "go.opentelemetry.io/otel/trace"
)

const (
	metricInterval    = 15 * time.Second
	defaultTracerName = "spenicle"
)

type Config struct {
	ServiceName string
	Version     string
	Endpoint    string
}

const (
	// where a plaintext collector listens: the port every OTLP/HTTP example names, so http://host
	// needs no port of its own.
	plaintextOTLPHTTPPort = "4318"
	// a TLS URL without a port keeps 443, because a proxy in front of the collector answers there,
	// and a collector that listens on 4318 says so in the variable.
	secureDefaultPort = "443"
)

//nolint:gochecknoglobals // one process-wide switch: did Setup install a log exporter.
var logs atomic.Bool

// LogsEnabled says whether a collector is configured, so the logger knows to fan out to it.
func LogsEnabled() bool { return logs.Load() }

//nolint:gochecknoglobals // one process-wide identity, written once by the command before Setup
var identity = struct {
	tracerName string
	version    string
	component  string
}{tracerName: defaultTracerName}

func SetIdentity(serviceName, version, component string) {
	if name := strings.TrimSpace(serviceName); name != "" {
		identity.tracerName = name
	}

	identity.version = version
	identity.component = component

	otel.SetTextMapPropagator(propagation.TraceContext{})
}

func CurrentComponent() string { return identity.component }

func StartSpan(ctx context.Context, name string) (context.Context, func()) {
	ctx, span := otel.Tracer(identity.tracerName).Start(ctx, name,
		oteltrace.WithAttributes(identityAttributes()...))

	return ctx, func() { span.End() }
}

// TraceParent is this context's place in a trace as the W3C header, which is what a job row has to
// carry so the worker's span joins the request that queued it instead of starting a new trace.
func TraceParent(ctx context.Context) string {
	carrier := propagation.MapCarrier{}

	otel.GetTextMapPropagator().Inject(ctx, carrier)

	return carrier.Get("traceparent")
}

func Extract(ctx context.Context, traceParent string) context.Context {
	if traceParent == "" {
		return ctx
	}

	return otel.GetTextMapPropagator().Extract(ctx,
		propagation.MapCarrier{"traceparent": traceParent})
}

func ExtractHeaders(ctx context.Context, header http.Header) context.Context {
	return otel.GetTextMapPropagator().Extract(ctx, propagation.HeaderCarrier(header))
}

func TraceID(ctx context.Context) string {
	span := oteltrace.SpanFromContext(ctx)
	if !span.SpanContext().IsValid() {
		return ""
	}

	return span.SpanContext().TraceID().String()
}

// Ref tags the current span with the ref the work is about. Spans may carry a
// ref; metrics never may.
func Ref(ctx context.Context, ref string) {
	oteltrace.SpanFromContext(ctx).SetAttributes(attribute.String(AttrRef, ref))
}

func identityAttributes() []attribute.KeyValue {
	attrs := make([]attribute.KeyValue, 0, 2)

	if identity.version != "" {
		attrs = append(attrs, attribute.String(AttrVersion, identity.version))
	}

	if identity.component != "" {
		attrs = append(attrs, attribute.String(AttrComponent, identity.component))
	}

	return attrs
}

// ParseEndpoint reads the address an OTLP/HTTP URL names, and whether the hop is plaintext. A port
// in the URL wins; without one a TLS URL keeps 443 and an http:// URL keeps the collector's 4318. A
// path is dropped, because each signal appends its own.
func ParseEndpoint(raw string) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", false
	}

	rest, insecure := strings.CutPrefix(trimmed, "http://")
	if !insecure {
		rest, _ = strings.CutPrefix(trimmed, "https://")
	}

	if i := strings.IndexByte(rest, '/'); i >= 0 {
		rest = rest[:i]
	}

	fallback := secureDefaultPort
	if insecure {
		fallback = plaintextOTLPHTTPPort
	}

	return hostPort(rest, fallback), insecure
}

func hostPort(raw, fallback string) string {
	if _, _, err := net.SplitHostPort(raw); err == nil {
		return raw
	}

	return net.JoinHostPort(strings.Trim(raw, "[]"), fallback)
}

type providers struct {
	traces  *trace.TracerProvider
	metrics *metric.MeterProvider
	logs    *sdklog.LoggerProvider
}

func Setup(ctx context.Context, cfg Config) (func(context.Context) error, error) {
	noop := func(context.Context) error { return nil }
	if strings.TrimSpace(cfg.Endpoint) == "" {
		return noop, nil
	}

	endpoint, insecure := ParseEndpoint(cfg.Endpoint)

	res, err := resource.New(ctx, resource.WithAttributes(
		attribute.String("service.name", cfg.ServiceName),
		attribute.String("service.version", cfg.Version),
	))
	if err != nil {
		return nil, fmt.Errorf("otel resource: %w", err)
	}

	built, err := install(ctx, res, endpoint, insecure)
	if err != nil {
		return nil, err
	}

	otel.SetTracerProvider(built.traces)
	otel.SetMeterProvider(built.metrics)
	otel.SetLoggerProvider(built.logs)
	logs.Store(true)

	if runtimeErr := runtime.Start(); runtimeErr != nil {
		return nil, fmt.Errorf("otel runtime instrumentation: %w", runtimeErr)
	}

	return built.shutdown, nil
}

func install(
	ctx context.Context,
	res *resource.Resource,
	endpoint string,
	insecure bool,
) (providers, error) {
	traceOpts := []otlptracehttp.Option{otlptracehttp.WithEndpoint(endpoint)}
	metricOpts := []otlpmetrichttp.Option{otlpmetrichttp.WithEndpoint(endpoint)}
	logOpts := []otlploghttp.Option{otlploghttp.WithEndpoint(endpoint)}

	if insecure {
		traceOpts = append(traceOpts, otlptracehttp.WithInsecure())
		metricOpts = append(metricOpts, otlpmetrichttp.WithInsecure())
		logOpts = append(logOpts, otlploghttp.WithInsecure())
	}

	traceExp, err := otlptracehttp.New(ctx, traceOpts...)
	if err != nil {
		return providers{}, fmt.Errorf("otlp trace exporter: %w", err)
	}

	metricExp, err := otlpmetrichttp.New(ctx, metricOpts...)
	if err != nil {
		return providers{}, fmt.Errorf("otlp metric exporter: %w", err)
	}

	logExp, err := otlploghttp.New(ctx, logOpts...)
	if err != nil {
		return providers{}, fmt.Errorf("otlp log exporter: %w", err)
	}

	return providers{
		traces: trace.NewTracerProvider(trace.WithBatcher(traceExp), trace.WithResource(res)),
		metrics: metric.NewMeterProvider(
			metric.WithResource(res),
			metric.WithReader(metric.NewPeriodicReader(metricExp, metric.WithInterval(metricInterval))),
		),
		logs: sdklog.NewLoggerProvider(
			sdklog.WithProcessor(sdklog.NewBatchProcessor(logExp)),
			sdklog.WithResource(res),
		),
	}, nil
}

func (p providers) shutdown(ctx context.Context) error {
	logErr := p.logs.Shutdown(ctx)
	traceErr := p.traces.Shutdown(ctx)
	metricErr := p.metrics.Shutdown(ctx)

	if logErr != nil {
		return fmt.Errorf("shutdown logs: %w", logErr)
	}

	if traceErr != nil {
		return fmt.Errorf("shutdown traces: %w", traceErr)
	}

	if metricErr != nil {
		return fmt.Errorf("shutdown metrics: %w", metricErr)
	}

	return nil
}
