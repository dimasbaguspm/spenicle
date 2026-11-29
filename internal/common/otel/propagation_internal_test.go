package telemetry

import (
	"testing"

	oteltrace "go.opentelemetry.io/otel/trace"
)

func TestTraceParentCarriesTheRequestIntoTheWorker(t *testing.T) {
	RecordSpans()

	requestCtx, endRequest := StartSpan(t.Context(), "Handler.Exports.Post")
	defer endRequest()

	traceParent := TraceParent(requestCtx)
	if traceParent == "" {
		t.Fatal("the request span wrote no traceparent")
	}

	wanted := oteltrace.SpanContextFromContext(requestCtx).TraceID()

	workerCtx, endWorker := StartSpan(Extract(t.Context(), traceParent), "Worker.Exports.Render")
	defer endWorker()

	if got := oteltrace.SpanContextFromContext(workerCtx).TraceID(); got != wanted {
		t.Fatalf("worker trace %s, want %s", got, wanted)
	}
}

func TestExtractLeavesAJobWithoutATraceAlone(t *testing.T) {
	RecordSpans()

	ctx := Extract(t.Context(), "")

	if oteltrace.SpanContextFromContext(ctx).IsValid() {
		t.Fatal("an empty traceparent produced a span context")
	}
}
