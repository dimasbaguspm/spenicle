package sqlite_test

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func TestOpenTightensDatabasePermissions(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "data")
	path := filepath.Join(dir, "spenicle.db")

	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}

	if err := os.WriteFile(path, nil, 0o644); err != nil {
		t.Fatalf("seed db file: %v", err)
	}

	db, err := sqlite.Open(t.Context(), sqlite.Config{Path: path})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	assertPerm(t, dir, 0o700)
	assertPerm(t, path, 0o600)

	for _, suffix := range []string{"-wal", "-shm"} {
		if info, statErr := os.Stat(path + suffix); statErr == nil {
			if got := info.Mode().Perm(); got != 0o600 {
				t.Fatalf("%s mode = %o, want 600", path+suffix, got)
			}
		}
	}

	if err := db.Close(); err != nil {
		t.Fatalf("close: %v", err)
	}
}

func assertPerm(t *testing.T, path string, want os.FileMode) {
	t.Helper()

	info, err := os.Stat(path)
	if err != nil {
		t.Fatalf("stat %s: %v", path, err)
	}

	if got := info.Mode().Perm(); got != want {
		t.Fatalf("%s mode = %o, want %o", path, got, want)
	}
}
