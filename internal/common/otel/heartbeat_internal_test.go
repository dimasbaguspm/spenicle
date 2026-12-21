package telemetry

import (
	"context"
	"sync"
	"testing"
	"time"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	sdkmetric "go.opentelemetry.io/otel/sdk/metric"
	"go.opentelemetry.io/otel/sdk/metric/metricdata"
)

func TestWorkerHeartbeatGauge(t *testing.T) {
	reader := sdkmetric.NewManualReader()
	previous := otel.GetMeterProvider()

	otel.SetMeterProvider(sdkmetric.NewMeterProvider(sdkmetric.WithReader(reader)))
	t.Cleanup(func() { otel.SetMeterProvider(previous) })

	instrumentsOnce = sync.Once{}
	instrumentsValue = nil

	t.Cleanup(func() {
		instrumentsOnce = sync.Once{}
		instrumentsValue = nil
	})

	at := time.Date(2026, 4, 15, 9, 0, 0, 0, time.UTC)
	RecordWorkerHeartbeat(context.Background(), "business", at)

	var collected metricdata.ResourceMetrics
	if err := reader.Collect(context.Background(), &collected); err != nil {
		t.Fatalf("collect: %v", err)
	}

	for _, scope := range collected.ScopeMetrics {
		for _, read := range scope.Metrics {
			if read.Name != "spenicle.worker.last_run.timestamp" {
				continue
			}

			data, ok := read.Data.(metricdata.Gauge[float64])
			if !ok || len(data.DataPoints) != 1 {
				t.Fatalf("heartbeat data = %#v", read.Data)
			}

			point := data.DataPoints[0]
			if point.Value != float64(at.Unix()) {
				t.Fatalf("heartbeat = %v, want %v", point.Value, float64(at.Unix()))
			}

			database, found := point.Attributes.Value(attribute.Key(AttrDatabase))
			if !found || database.AsString() != "business" {
				t.Fatalf("database attribute = %v (found=%v), want business", database, found)
			}

			return
		}
	}

	t.Fatal("spenicle.worker.last_run.timestamp was not recorded")
}
