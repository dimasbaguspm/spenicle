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

// wantSchemaVersion is the version the files in migrations/ add up to. A new migration bumps
// this line, and the fixtures below rewind a real database instead of faking its rows, so a
// file that alters a table 0001 made fails here instead of in CI.
const wantSchemaVersion = 12

func TestMigrateRefusesUnsupportedSchemaVersions(t *testing.T) {
	tests := []struct {
		name        string
		versions    []int
		keep        int
		wantErr     bool
		wantMessage string
	}{
		{name: "fresh database"},
		// a released database records 0001 only, and carries the tables 0001 made: the later
		// files build on them, so the versions after it must still run in order
		{name: "a database one release behind", keep: 1},
		{
			name:     "a database from the future",
			versions: []int{wantSchemaVersion + 1},
			wantErr:  true,
			wantMessage: fmt.Sprintf("unsupported schema version %d: this build has schema version %d "+
				"and does not upgrade an existing database", wantSchemaVersion+1, wantSchemaVersion),
		},
		{
			name:        "mixed versions",
			versions:    []int{1, wantSchemaVersion + 1},
			wantErr:     true,
			wantMessage: fmt.Sprintf("unsupported schema version %d", wantSchemaVersion+1),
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

			if tc.keep > 0 {
				rewindTo(ctx, t, db, tc.keep)
			} else {
				seedMigrationVersions(ctx, t, db, tc.versions)
			}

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

	if version != wantSchemaVersion || applied != wantSchemaVersion {
		t.Fatalf("migration state = %d/%d, want %d/%d", version, applied,
			wantSchemaVersion, wantSchemaVersion)
	}
}

// rewindTo turns a migrated database back into the shape `keep` left on disk, so a test
// replays an older instance without hand-writing a schema that drifts away from 0001. Every
// later file is undone in reverse: one that adds something earns its own undo, and one that
// only touches a table another undo drops needs none.
func rewindTo(ctx context.Context, t *testing.T, db *sql.DB, keep int) {
	t.Helper()

	if err := sqlite.Migrate(ctx, db); err != nil {
		t.Fatalf("migrate before rewind: %v", err)
	}

	undos := []struct {
		version    int
		statements []string
	}{
		// 0012 adds the assistant conversation, message and proposal tables.
		{version: 12, statements: []string{
			`DROP TABLE assistant_proposals`,
			`DROP TABLE assistant_messages`,
			`DROP TABLE assistant_conversations`,
		}},
		// 0010 adds the monthly budgets table and its two indexes.
		{version: 10, statements: []string{
			`DROP TABLE budgets`,
		}},
		// 0009 drops the running-balance checkpoints and the account balance cache.
		{version: 9, statements: []string{
			`ALTER TABLE accounts ADD COLUMN balance_minor INTEGER NOT NULL DEFAULT 0`,
			`ALTER TABLE accounts ADD COLUMN balance_dirty INTEGER NOT NULL DEFAULT 1`,
			`ALTER TABLE accounts ADD COLUMN balance_through_on TEXT`,
			`CREATE TABLE entry_balances (
				id            INTEGER PRIMARY KEY,
				ref TEXT NOT NULL UNIQUE,
				account_ref   TEXT NOT NULL REFERENCES accounts(ref),
				entry_ref     TEXT NOT NULL REFERENCES entries(ref),
				occurred_on   TEXT NOT NULL,
				balance_minor INTEGER NOT NULL
			)`,
			`CREATE UNIQUE INDEX ux_entry_balances_entry_ref ON entry_balances (account_ref, entry_ref)`,
			`CREATE INDEX ix_entry_balances_order ON entry_balances (account_ref, occurred_on, entry_ref)`,
		}},
		// 0008 adds the notification tables and their indexes.
		{version: 8, statements: []string{
			`DROP TABLE notification_outbox`,
			`DROP TABLE notification_preferences`,
			`DROP TABLE push_subscriptions`,
		}},
		// 0007 adds the free-form metadata columns.
		{version: 7, statements: []string{
			`ALTER TABLE payees DROP COLUMN metadata`,
			`ALTER TABLE accounts DROP COLUMN metadata`,
		}},
		// 0006 adds the watch snapshot and its index; the index goes before the columns.
		{version: 6, statements: []string{
			`DROP INDEX ix_mail_watch`,
			`ALTER TABLE mail_messages DROP COLUMN watch_pattern`,
			`ALTER TABLE mail_messages DROP COLUMN watch_kind`,
		}},
		// 0005 adds the index-bearing mail columns, so both indexes go before the columns do.
		{version: 5, statements: []string{
			`DROP INDEX ix_mail_received`,
			`DROP INDEX ix_mail_from`,
			`ALTER TABLE mail_messages DROP COLUMN content_purged_at`,
			`ALTER TABLE mail_messages DROP COLUMN body_text`,
			`ALTER TABLE mail_messages DROP COLUMN snippet`,
			`ALTER TABLE mail_messages DROP COLUMN from_name`,
			`ALTER TABLE mail_messages DROP COLUMN from_address`,
			`ALTER TABLE mail_messages DROP COLUMN subject`,
		}},
		// 0003 adds a column to users, which 0002's undo takes away with the table.
		{version: 4, statements: []string{
			`ALTER TABLE payees DROP COLUMN lat_e6`,
			`ALTER TABLE payees DROP COLUMN lng_e6`,
		}},
		{version: 2, statements: []string{
			`DROP TABLE sessions`,
			`DROP TABLE users`,
		}},
	}

	for _, undo := range undos {
		if undo.version <= keep {
			continue
		}

		for _, statement := range undo.statements {
			if _, err := db.ExecContext(ctx, statement); err != nil {
				t.Fatalf("undo %d: %s: %v", undo.version, statement, err)
			}
		}
	}

	if _, err := db.ExecContext(ctx,
		`DELETE FROM schema_migrations WHERE version > ?`, keep); err != nil {
		t.Fatalf("forget the versions after %d: %v", keep, err)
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

	rewindTo(ctx, t, db, 1)

	if err := sqlite.Migrate(ctx, db); err != nil {
		t.Fatalf("migrate again: %v", err)
	}

	assertMigrationState(ctx, t, db)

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

func TestMigrateRepairsLegacyOpeningAccountKind(t *testing.T) {
	ctx := t.Context()
	db, err := sqlite.Open(ctx, sqlite.Config{Path: filepath.Join(t.TempDir(), "spenicle.db")})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	defer func() { _ = db.Close() }()

	if err := sqlite.Migrate(ctx, db); err != nil {
		t.Fatalf("first migrate: %v", err)
	}

	if _, err := db.ExecContext(ctx, `
		INSERT INTO accounts (ref, name, kind, currency, created_at)
		VALUES (?, 'Penyesuaian Saldo', 'income', 'IDR', '2026-01-01T00:00:00Z')`,
		"00000000000000000000000000000001"); err != nil {
		t.Fatalf("insert legacy account: %v", err)
	}

	if err := sqlite.Migrate(ctx, db); err != nil {
		t.Fatalf("second migrate: %v", err)
	}

	var kind string
	if err := db.QueryRowContext(ctx,
		`SELECT kind FROM accounts WHERE name = 'Penyesuaian Saldo'`).Scan(&kind); err != nil {
		t.Fatalf("read account kind: %v", err)
	}

	if kind != "equity" {
		t.Fatalf("kind = %q, want equity", kind)
	}
}
