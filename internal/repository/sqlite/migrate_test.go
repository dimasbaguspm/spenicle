package sqlite_test

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func TestMigrateRefusesUnsupportedSchemaVersions(t *testing.T) {
	tests := []struct {
		name        string
		versions    []int
		wantErr     bool
		wantMessage string
	}{
		{name: "fresh database"},
		// a released database records 0001 only: the later files build on the tables they
		// create, so the versions after it must still run in order
		{name: "a database one release behind", versions: []int{1}},
		{
			name:     "a database from the future",
			versions: []int{6},
			wantErr:  true,
			wantMessage: "unsupported schema version 6: this build has schema version 3 " +
				"and does not upgrade an existing database",
		},
		{
			name:        "mixed versions",
			versions:    []int{1, 6},
			wantErr:     true,
			wantMessage: "unsupported schema version 6",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			ctx := t.Context()
			db, err := sqlite.Open(ctx, sqlite.Config{Path: filepath.Join(t.TempDir(), "spenicle.db")})
			if err != nil {
				t.Fatalf("open: %v", err)
			}

			defer func() { _ = db.Close() }()

			seedMigrationVersions(ctx, t, db, tc.versions)

			err = sqlite.Migrate(ctx, db)
			if tc.wantErr {
				assertUnsupportedMigrationError(t, err, tc.wantMessage)

				return
			}

			if err != nil {
				t.Fatalf("migrate: %v", err)
			}

			assertMigrationState(ctx, t, db)
		})
	}
}

func seedMigrationVersions(ctx context.Context, t *testing.T, db *sql.DB, versions []int) {
	t.Helper()

	if len(versions) == 0 {
		return
	}

	if _, err := db.ExecContext(ctx,
		`CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)`); err != nil {
		t.Fatalf("create schema_migrations: %v", err)
	}

	for _, version := range versions {
		if _, err := db.ExecContext(ctx,
			`INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)`,
			version, "2026-01-01T00:00:00Z"); err != nil {
			t.Fatalf("record version %d: %v", version, err)
		}
	}
}

func assertUnsupportedMigrationError(t *testing.T, err error, wantMessage string) {
	t.Helper()

	if !errors.Is(err, sqlite.ErrUnsupportedSchema) {
		t.Fatalf("migrate error = %v, want unsupported schema", err)
	}

	if !strings.Contains(err.Error(), wantMessage) {
		t.Fatalf("migrate error = %q, want it to mention %q", err, wantMessage)
	}
}

func assertMigrationState(ctx context.Context, t *testing.T, db *sql.DB) {
	t.Helper()

	version, applied, err := migrateState(ctx, db)
	if err != nil {
		t.Fatalf("read migration state: %v", err)
	}

	if version != 3 || applied != 3 {
		t.Fatalf("migration state = %d/%d, want 3/3", version, applied)
	}
}

// TestMigrateUpgradesAReleasedDatabase replays the v1.2.3 shape: 0001 applied, no
// users and no sessions. The next boot must add them instead of refusing, because
// that database belongs to someone who already keeps their ledger in it.
func TestMigrateUpgradesAReleasedDatabase(t *testing.T) {
	ctx := t.Context()

	db, err := sqlite.Open(ctx, sqlite.Config{Path: filepath.Join(t.TempDir(), "spenicle.db")})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	defer func() { _ = db.Close() }()

	if migrateErr := sqlite.Migrate(ctx, db); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	for _, statement := range []string{
		`DROP TABLE sessions`,
		`DROP TABLE users`,
		`DELETE FROM schema_migrations WHERE version >= 2`,
	} {
		if _, execErr := db.ExecContext(ctx, statement); execErr != nil {
			t.Fatalf("%s: %v", statement, execErr)
		}
	}

	if err := sqlite.Migrate(ctx, db); err != nil {
		t.Fatalf("migrate again: %v", err)
	}

	if version, applied, stateErr := migrateState(ctx, db); stateErr != nil || version != 3 ||
		applied != 3 {
		t.Fatalf("migration state = %d/%d, want 3/3: %v", version, applied, stateErr)
	}

	for _, table := range []string{"users", "sessions"} {
		var exists bool
		if queryErr := db.QueryRowContext(ctx,
			`SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?)`,
			table).Scan(&exists); queryErr != nil || !exists {
			t.Fatalf("a released database must gain %q: exists=%v err=%v", table, exists, queryErr)
		}
	}
}

func TestMigrateSurvivesTwoHandlesAtOnce(t *testing.T) {
	path := filepath.Join(t.TempDir(), "spenicle.db")
	ctx := t.Context()

	first, err := sqlite.New(ctx, sqlite.Config{Path: path})
	if err != nil {
		t.Fatalf("open first handle: %v", err)
	}

	defer func() { _ = first.Close(ctx) }()

	second, err := sqlite.New(ctx, sqlite.Config{Path: path})
	if err != nil {
		t.Fatalf("open second handle: %v", err)
	}

	defer func() { _ = second.Close(ctx) }()

	start := make(chan struct{})
	errs := make(chan error, 2)

	var running sync.WaitGroup

	for _, db := range []*sql.DB{first.DB(), second.DB()} {
		running.Add(1)

		go func() {
			defer running.Done()
			<-start
			errs <- sqlite.Migrate(ctx, db)
		}()
	}

	close(start)
	running.Wait()
	close(errs)

	for err := range errs {
		if err != nil {
			t.Fatalf("concurrent migrate: %v", err)
		}
	}

	version, applied, err := migrateState(ctx, first.DB())
	if err != nil {
		t.Fatalf("read migration state: %v", err)
	}

	secondVersion, secondApplied, err := migrateState(ctx, second.DB())
	if err != nil {
		t.Fatalf("read migration state: %v", err)
	}

	if version != secondVersion || applied != secondApplied {
		t.Fatalf("handles disagree: %d/%d rows and %d/%d rows", version, applied, secondVersion, secondApplied)
	}

	if applied != version {
		t.Fatalf("schema_migrations holds %d rows for version %d: a version was applied twice or skipped",
			applied, version)
	}

	if version < 1 {
		t.Fatalf("schema version = %d, want the embedded migrations applied", version)
	}
}

func migrateState(ctx context.Context, db *sql.DB) (int, int, error) {
	var (
		version int
		applied int
	)

	err := db.QueryRowContext(ctx, `SELECT MAX(version), COUNT(*) FROM schema_migrations`).Scan(&version, &applied)
	if err != nil {
		return 0, 0, fmt.Errorf("migration state: %w", err)
	}

	return version, applied, nil
}
