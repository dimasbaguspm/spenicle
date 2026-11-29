package logging

import (
	"context"
	"log/slog"

	"go.opentelemetry.io/contrib/bridges/otelslog"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

// bridged sends every record to stdout and, when a collector is configured, to it as well: the line
// a person reads in `docker logs` is the line they search for in the backend, under the same trace.
// Without an endpoint the fan-out is the handler itself, so nothing changes for a laptop.
func bridged(handler slog.Handler, scope string) slog.Handler {
	if !telemetry.LogsEnabled() {
		return handler
	}

	return fanout{handlers: []slog.Handler{handler, otelslog.NewHandler(scope)}}
}

type fanout struct{ handlers []slog.Handler }

func (f fanout) Enabled(ctx context.Context, level slog.Level) bool {
	for _, handler := range f.handlers {
		if handler.Enabled(ctx, level) {
			return true
		}
	}

	return false
}

func (f fanout) Handle(ctx context.Context, record slog.Record) error {
	for _, handler := range f.handlers {
		if handler.Enabled(ctx, record.Level) {
			_ = handler.Handle(ctx, record.Clone())
		}
	}

	return nil
}

func (f fanout) WithAttrs(attrs []slog.Attr) slog.Handler {
	branched := make([]slog.Handler, 0, len(f.handlers))

	for _, handler := range f.handlers {
		branched = append(branched, handler.WithAttrs(attrs))
	}

	return fanout{handlers: branched}
}

func (f fanout) WithGroup(name string) slog.Handler {
	branched := make([]slog.Handler, 0, len(f.handlers))

	for _, handler := range f.handlers {
		branched = append(branched, handler.WithGroup(name))
	}

	return fanout{handlers: branched}
}
