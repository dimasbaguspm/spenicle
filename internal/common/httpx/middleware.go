package httpx

import (
	"log/slog"
	"net/http"
	"net/url"
	"time"

	"go.opentelemetry.io/otel/codes"
	oteltrace "go.opentelemetry.io/otel/trace"

	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
)

func CORS() Middleware {
	const maxAge = "600"

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origin := r.Header.Get("Origin")
			allowed := sameOrigin(origin, r.Host)

			if origin != "" {
				w.Header().Add("Vary", "Origin")
			}

			if allowed {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS")
				w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
				w.Header().Set("Access-Control-Expose-Headers", "Content-Disposition, X-Request-Id")
				w.Header().Set("Access-Control-Max-Age", maxAge)
			}

			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)

				return
			}

			if origin != "" && !allowed && unsafeMethod(r.Method) {
				WriteError(w, http.StatusForbidden, "forbidden", "cross-origin request refused")

				return
			}

			next.ServeHTTP(w, r)
		})
	}
}

func unsafeMethod(method string) bool {
	switch method {
	case http.MethodPost, http.MethodPatch, http.MethodPut, http.MethodDelete:
		return true
	default:
		return false
	}
}

// SecurityHeaders adds the browser defenses that apply to every response: no MIME
// sniffing, no framing, no referrer leakage and no device permission beyond this origin.
func SecurityHeaders() Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			header := w.Header()
			header.Set("X-Content-Type-Options", "nosniff")
			header.Set("Referrer-Policy", "no-referrer")
			header.Set("X-Frame-Options", "DENY")
			header.Set("Content-Security-Policy", "frame-ancestors 'none'")
			header.Set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=(self)")

			next.ServeHTTP(w, r)
		})
	}
}

// sameOrigin is deliberately all-or-nothing: the SPA is served by this process on
// this host, so a browser has no legitimate reason to call it from anywhere else.
// Reflecting an arbitrary Origin used to be harmless with a bearer header; with a
// session cookie it would be a cross-site write, so the host has to match exactly.
func sameOrigin(origin, host string) bool {
	if origin == "" {
		return false
	}

	parsed, err := url.Parse(origin)

	return err == nil && (parsed.Scheme == "http" || parsed.Scheme == "https") &&
		parsed.Host == host && parsed.User == nil && parsed.Path == "" &&
		parsed.RawQuery == "" && parsed.Fragment == ""
}

func Recover(logger *logging.Logger) Middleware {
	//nolint:contextcheck // the panic guard calls no downstream function to inherit a context into
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				if recovered := recover(); recovered != nil {
					logger.Error(r.Context(), "panic",
						slog.Any("value", recovered),
						slog.String("path", r.URL.Path))
					WriteServerError(w, "unexpected failure", RequestID(r.Context()))
				}
			}()

			next.ServeHTTP(w, r)
		})
	}
}

// Observe is the one place a request becomes a span and a metric. The route is
// the router's pattern, never the raw path: a ref in an attribute is a defect.
func Observe(routeOf func(*http.Request) string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			route := routeOf(r)

			ctx, endSpan := telemetry.StartSpan(
				telemetry.ExtractHeaders(r.Context(), r.Header), r.Method+" "+route,
			)
			defer endSpan()

			telemetry.AddHTTPInFlight(ctx, r.Method, route, 1)

			defer telemetry.AddHTTPInFlight(ctx, r.Method, route, -1)

			requestID := telemetry.TraceID(ctx)
			if requestID == "" {
				requestID = uuid.New()
			}

			ctx = WithRequestID(ctx, requestID)
			w.Header().Set("X-Request-Id", requestID)

			recorder := &Recorder{ResponseWriter: w}
			start := time.Now()

			next.ServeHTTP(recorder, r.WithContext(ctx))

			status := recorder.Status
			if status == 0 {
				status = http.StatusOK
			}

			telemetry.RecordHTTPRequest(ctx, r.Method, route, status, time.Since(start))

			span := oteltrace.SpanFromContext(ctx)
			span.SetAttributes(telemetry.HTTPAttributes(r.Method, route, status)...)

			if status >= http.StatusInternalServerError {
				span.SetStatus(codes.Error, http.StatusText(status))
			}
		})
	}
}

func Log(logger *logging.Logger) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			recorder := &Recorder{ResponseWriter: w}

			next.ServeHTTP(recorder, r)

			logger.Info(r.Context(), "http",
				slog.String("method", r.Method),
				slog.String("path", r.URL.Path),
				slog.Int("status", recorder.Status),
				slog.Int("bytes", recorder.Bytes),
				slog.Int64("duration_ms", time.Since(start).Milliseconds()))
		})
	}
}
