package httpcmd_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync"
	"testing"
	"time"

	httpcmd "github.com/dimasbaguspm/spenicle/cmd/http"
	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/exports"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
	"github.com/dimasbaguspm/spenicle/internal/module/settings"
	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

const concurrentSecret = "concurrent-secret-0123456789"

type concurrentFixture struct {
	handler  http.Handler
	cookie   *http.Cookie
	store    *sqlite.Store
	cash     string
	unsorted string
}

func newConcurrentFixture(t *testing.T) concurrentFixture {
	t.Helper()

	ctx := t.Context()
	dir := t.TempDir()

	store, err := sqlite.New(ctx, sqlite.Config{Path: filepath.Join(dir, "spenicle.db")})
	if err != nil {
		t.Fatalf("open store: %v", err)
	}

	t.Cleanup(func() { _ = store.Close(ctx) })

	if migrateErr := sqlite.Migrate(ctx, store.DB()); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	sealer, err := seal.New(concurrentSecret)
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	if _, baselineErr := store.EnsureBaseline(ctx, "IDR", sealer.Fingerprint()); baselineErr != nil {
		t.Fatalf("baseline: %v", baselineErr)
	}

	settingsService := settings.New(store, sealer, clock.System{})
	if _, _, settingsErr := settingsService.EnsureInitial(ctx, "UTC"); settingsErr != nil {
		t.Fatalf("settings: %v", settingsErr)
	}

	authService := auth.New(store, sealer, clock.System{})
	if _, _, ensureErr := authService.EnsureUser(ctx, "Concurrent-password-1234"); ensureErr != nil {
		t.Fatalf("ensure owner: %v", ensureErr)
	}

	_, credential, issueErr := authService.Issue(ctx, auth.Device{UserAgent: "concurrent-test"})
	if issueErr != nil {
		t.Fatalf("issue session: %v", issueErr)
	}

	artifacts, err := filestore.New(filepath.Join(dir, "artifacts"), []byte(concurrentSecret))
	if err != nil {
		t.Fatalf("artifacts: %v", err)
	}

	ledgerService := ledger.New(store, store, store, settingsService, nil, clock.System{}, nil)
	captureService := captures.New(
		store, ledgerService, sealer, artifacts, store, nil, store, clock.System{}, nil,
	)
	exportService := exports.New(store, store, store, nil, time.Hour, clock.System{})

	logger := logging.New(telemetry.ComponentHTTP)
	handler := httpcmd.New(handlers.Deps{
		Auth:          authService,
		Sessions:      authService,
		Ledger:        ledgerService,
		Captures:      captureService,
		Exports:       exportService,
		Accounts:      store,
		Payees:        store,
		Settings:      settingsService,
		ArtifactFiles: artifacts,
		Logger:        logger,
		MaxBodyBytes:  1 << 20,
	})

	fixture := concurrentFixture{
		handler: handler,
		cookie:  &http.Cookie{Name: auth.CookieName, Value: credential},
		store:   store,
	}

	if err := store.DB().QueryRowContext(ctx,
		`SELECT ref FROM accounts WHERE name = 'Cash'`).Scan(&fixture.cash); err != nil {
		t.Fatalf("cash ref: %v", err)
	}

	if err := store.DB().QueryRowContext(ctx,
		`SELECT ref FROM accounts WHERE name = 'Unsorted'`).Scan(&fixture.unsorted); err != nil {
		t.Fatalf("unsorted ref: %v", err)
	}

	return fixture
}

type concurrentResult struct {
	status int
	ref    string
	err    error
}

func postConcurrent(
	ctx context.Context,
	handler http.Handler,
	cookie *http.Cookie,
	path string,
	body []byte,
) concurrentResult {
	request := httptest.NewRequestWithContext(ctx, http.MethodPost, path, bytes.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	request.AddCookie(cookie)
	recorder := httptest.NewRecorder()

	handler.ServeHTTP(recorder, request)

	var document struct {
		Ref string `json:"ref"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &document); err != nil {
		return concurrentResult{status: recorder.Code, err: fmt.Errorf("decode response: %w", err)}
	}

	return concurrentResult{status: recorder.Code, ref: document.Ref}
}

func runConcurrent(
	ctx context.Context,
	handler http.Handler,
	cookie *http.Cookie,
	path string,
	body string,
	workers int,
) []concurrentResult {
	start := make(chan struct{})
	results := make(chan concurrentResult, workers)

	var wait sync.WaitGroup

	for range workers {
		wait.Add(1)

		go func() {
			defer wait.Done()

			<-start
			results <- postConcurrent(ctx, handler, cookie, path, []byte(body))
		}()
	}

	close(start)
	wait.Wait()
	close(results)

	out := make([]concurrentResult, 0, workers)
	for result := range results {
		out = append(out, result)
	}

	return out
}

func assertIdempotentResults(
	t *testing.T,
	results []concurrentResult,
	createdStatus, replayStatus int,
) string {
	t.Helper()

	ref := ""
	created := 0
	replayed := 0

	for _, result := range results {
		if result.err != nil {
			t.Fatalf("request failed: %v", result.err)
		}

		switch result.status {
		case createdStatus:
			created++
		case replayStatus:
			replayed++
		default:
			t.Fatalf("unexpected status %d for ref %q", result.status, result.ref)
		}

		if result.ref == "" {
			t.Fatalf("status %d carried no ref", result.status)
		}

		if ref == "" {
			ref = result.ref
		} else if ref != result.ref {
			t.Fatalf("concurrent requests returned different refs: %q vs %q", ref, result.ref)
		}
	}

	if created != 1 || replayed != len(results)-1 {
		t.Fatalf("created=%d replayed=%d, want 1 and %d", created, replayed, len(results)-1)
	}

	return ref
}

func countRows(ctx context.Context, t *testing.T, store *sqlite.Store, query string, args ...any) int {
	t.Helper()

	var count int
	if err := store.DB().QueryRowContext(ctx, query, args...).Scan(&count); err != nil {
		t.Fatalf("count rows: %v", err)
	}

	return count
}

func TestConcurrentIdempotentCreates(t *testing.T) {
	const workers = 8

	fixture := newConcurrentFixture(t)
	ctx := t.Context()

	t.Run("entries", func(t *testing.T) {
		body := fmt.Sprintf(`{
			"idempotency_key":"concurrent-entry-1",
			"occurred_on":"2026-02-14",
			"currency":"IDR",
			"note":"parallel entry",
			"postings":[
				{"account_ref":%q,"amount_minor":"-25000"},
				{"account_ref":%q,"amount_minor":"25000"}
			]
		}`, fixture.cash, fixture.unsorted)

		results := runConcurrent(
			ctx, fixture.handler, fixture.cookie, "/api/entries", body, workers,
		)
		assertIdempotentResults(t, results, http.StatusCreated, http.StatusOK)

		if count := countRows(ctx, t, fixture.store,
			`SELECT COUNT(*) FROM entries WHERE idempotency_key = ?`, "concurrent-entry-1"); count != 1 {
			t.Fatalf("entries rows = %d, want 1", count)
		}
	})

	t.Run("captures", func(t *testing.T) {
		body := `{"idempotency_key":"concurrent-capture-1","kind":"manual","raw_text":"parallel capture"}`

		results := runConcurrent(
			ctx, fixture.handler, fixture.cookie, "/api/captures", body, workers,
		)
		assertIdempotentResults(t, results, http.StatusAccepted, http.StatusOK)

		if count := countRows(ctx, t, fixture.store,
			`SELECT COUNT(*) FROM captures WHERE idempotency_key = ?`, "concurrent-capture-1"); count != 1 {
			t.Fatalf("captures rows = %d, want 1", count)
		}
	})

	t.Run("exports", func(t *testing.T) {
		body := `{"idempotency_key":"concurrent-export-1","format":"json"}`

		results := runConcurrent(
			ctx, fixture.handler, fixture.cookie, "/api/exports", body, workers,
		)
		assertIdempotentResults(t, results, http.StatusCreated, http.StatusOK)

		if count := countRows(ctx, t, fixture.store,
			`SELECT COUNT(*) FROM exports WHERE idempotency_key = ?`, "concurrent-export-1"); count != 1 {
			t.Fatalf("exports rows = %d, want 1", count)
		}
	})
}
