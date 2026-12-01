package telemetry

import (
	"context"
	"sync"
	"testing"
	"time"

	"go.opentelemetry.io/otel"
	sdkmetric "go.opentelemetry.io/otel/sdk/metric"
	"go.opentelemetry.io/otel/sdk/metric/metricdata"
)

// One collect of every instrument, so a test can read what a backend would receive.
func collect(t *testing.T) map[string][]float64 {
	t.Helper()

	reader := sdkmetric.NewManualReader()
	previous := otel.GetMeterProvider()

	otel.SetMeterProvider(sdkmetric.NewMeterProvider(sdkmetric.WithReader(reader)))
	t.Cleanup(func() { otel.SetMeterProvider(previous) })

	// the instrument set is built once per process against whichever provider was current then
	instrumentsOnce = sync.Once{}
	instrumentsValue = nil

	t.Cleanup(func() {
		instrumentsOnce = sync.Once{}
		instrumentsValue = nil
	})

	ctx := context.Background()
	RecordHTTPRequest(ctx, "GET", "GET /api/entries", 200, 12*time.Millisecond)
	RecordWorkerRun(ctx, JobRecurring, OutcomeOK, 3, 900*time.Millisecond)
	RecordExportBytes(ctx, 3<<20)

	var collected metricdata.ResourceMetrics
	if err := reader.Collect(ctx, &collected); err != nil {
		t.Fatalf("collect: %v", err)
	}

	bounds := map[string][]float64{}

	for _, scope := range collected.ScopeMetrics {
		for _, read := range scope.Metrics {
			switch data := read.Data.(type) {
			case metricdata.Histogram[float64]:
				bounds[read.Name] = data.DataPoints[0].Bounds
			case metricdata.Histogram[int64]:
				bounds[read.Name] = data.DataPoints[0].Bounds
			default:
				continue
			}
		}
	}

	return bounds
}

func TestHistogramsMeasureInTheirOwnUnit(t *testing.T) {
	bounds := collect(t)

	tests := []struct {
		name string
		want []float64
	}{
		{"spenicle.http.server.duration", latencyBounds},
		{"spenicle.worker.run.duration", latencyBounds},
		{"spenicle.exports.bytes", byteBounds},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, found := bounds[tc.name]
			if !found {
				t.Fatalf("%s was not recorded", tc.name)
			}

			if len(got) != len(tc.want) {
				t.Fatalf("bounds = %v, want %v", got, tc.want)
			}

			for index, want := range tc.want {
				if got[index] != want {
					t.Fatalf("bound %d = %v, want %v", index, got[index], want)
				}
			}
		})
	}
}

// The defect this guards: the SDK default bounds are the millisecond ladder applied to a second
// instrument, so every route under five seconds reads the same p95 out of histogram_quantile.
func TestLatencyResolvesAFastRequest(t *testing.T) {
	first := latencyBounds[0]
	if first > 0.005 {
		t.Fatalf("first bound = %v, want at most 5ms", first)
	}

	var narrow int

	for index := 1; index < len(latencyBounds); index++ {
		if latencyBounds[index] <= 0.5 {
			narrow++
		}
	}

	if narrow < 5 {
		t.Fatalf("%d bounds below 500ms, want at least 5", narrow)
	}

	if latencyBounds[len(latencyBounds)-1] < 10 {
		t.Fatalf("last bound = %v, want at least 10s", latencyBounds[len(latencyBounds)-1])
	}
}
