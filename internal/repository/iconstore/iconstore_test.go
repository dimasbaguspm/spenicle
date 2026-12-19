package iconstore_test

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/repository/iconstore"
)

const testHash = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

func TestStoreTightensPermissions(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "icons")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}

	store, err := iconstore.New(dir)
	if err != nil {
		t.Fatalf("new store: %v", err)
	}

	if putErr := store.Put(t.Context(), testHash, []byte(strings.Repeat("x", 12))); putErr != nil {
		t.Fatalf("put: %v", putErr)
	}

	info, err := os.Stat(dir)
	if err != nil {
		t.Fatalf("stat dir: %v", err)
	}
	if got := info.Mode().Perm(); got != 0o700 {
		t.Fatalf("dir mode = %o, want 700", got)
	}

	fileInfo, err := os.Stat(filepath.Join(dir, testHash[:2], testHash))
	if err != nil {
		t.Fatalf("stat icon: %v", err)
	}
	if got := fileInfo.Mode().Perm(); got != 0o600 {
		t.Fatalf("icon mode = %o, want 600", got)
	}
}
