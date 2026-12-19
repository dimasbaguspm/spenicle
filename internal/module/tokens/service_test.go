package tokens_test

import (
	"database/sql"
	"path/filepath"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type fixedClock struct{ at time.Time }

func (c *fixedClock) Now() time.Time { return c.at }

func newTokenFixture(t *testing.T) (*tokens.Service, *sqlite.Store, *fixedClock) {
	t.Helper()

	db, err := sqlite.Open(t.Context(), sqlite.Config{
		Path: filepath.Join(t.TempDir(), "tokens.db"),
	})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	t.Cleanup(func() { _ = db.Close() })

	if migrateErr := sqlite.Migrate(t.Context(), db); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	store := sqlite.NewStore(db)
	sealer, err := seal.New("0123456789abcdef0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	clock := &fixedClock{at: time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)}

	return tokens.New(store, sealer, clock, logging.New(telemetry.ComponentHTTP)), store, clock
}

func readLastUsed(t *testing.T, store *sqlite.Store, ref string) sql.NullString {
	t.Helper()

	var stamp sql.NullString
	if err := store.DB().QueryRowContext(t.Context(),
		`SELECT last_used_at FROM api_tokens WHERE ref = ?`, ref).Scan(&stamp); err != nil {
		t.Fatalf("read last_used_at: %v", err)
	}

	return stamp
}

func verifyAt(
	t *testing.T,
	service *tokens.Service,
	plain string,
	clock *fixedClock,
	at time.Time,
) {
	t.Helper()

	clock.at = at

	if _, found, err := service.Verify(t.Context(), plain); err != nil || !found {
		t.Fatalf("verify at %s: found=%v err=%v", at, found, err)
	}
}

func TestVerifyThrottlesUsageStamp(t *testing.T) {
	service, store, clock := newTokenFixture(t)

	token, plain, err := service.Create(t.Context(), tokens.CreateInput{
		Name:   "agent",
		Scopes: []string{constant.ScopeEntriesRead},
	})
	if err != nil {
		t.Fatalf("create token: %v", err)
	}

	verifyAt(t, service, plain, clock, clock.at)
	first := readLastUsed(t, store, token.Ref)
	if !first.Valid || first.String != clock.at.Format(constant.TimestampLayout) {
		t.Fatalf("first last_used_at = %q", first.String)
	}

	verifyAt(t, service, plain, clock, clock.at.Add(30*time.Second))
	early := readLastUsed(t, store, token.Ref)
	if early != first {
		t.Fatalf("last_used_at moved inside the throttle: %q -> %q", first.String, early.String)
	}

	verifyAt(t, service, plain, clock, clock.at.Add(tokens.TouchInterval))
	later := readLastUsed(t, store, token.Ref)
	if !later.Valid || later.String == first.String {
		t.Fatalf("last_used_at did not advance after the interval: %q", later.String)
	}
}
