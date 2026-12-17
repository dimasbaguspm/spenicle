package filestore_test

import (
	"bytes"
	"path/filepath"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/repository/filestore"
)

func TestPartsDistinctKeysWithPunctuationDoNotCollide(t *testing.T) {
	parts, err := filestore.NewParts(filepath.Join(t.TempDir(), "imports"))
	if err != nil {
		t.Fatal(err)
	}

	firstKey, secondKey := "client/a", "client?a"
	first, second := []byte("first upload"), []byte("second upload")

	if _, appendErr := parts.Append(t.Context(), firstKey, first); appendErr != nil {
		t.Fatal(appendErr)
	}
	if _, appendErr := parts.Append(t.Context(), secondKey, second); appendErr != nil {
		t.Fatal(appendErr)
	}

	gotFirst, err := parts.Read(t.Context(), firstKey)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(gotFirst, first) {
		t.Fatalf("first key bytes = %q, want %q", gotFirst, first)
	}

	gotSecond, err := parts.Read(t.Context(), secondKey)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(gotSecond, second) {
		t.Fatalf("second key bytes = %q, want %q", gotSecond, second)
	}
}

func TestTruncateRefusesToGrowAnExistingPart(t *testing.T) {
	parts, err := filestore.NewParts(filepath.Join(t.TempDir(), "imports"))
	if err != nil {
		t.Fatal(err)
	}

	key := "short"
	if _, appendErr := parts.Append(t.Context(), key, []byte("abc")); appendErr != nil {
		t.Fatal(appendErr)
	}

	if truncErr := parts.Truncate(t.Context(), key, 10); truncErr == nil {
		t.Fatal("truncate grew a short import part instead of refusing")
	}

	got, err := parts.Read(t.Context(), key)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(got, []byte("abc")) {
		t.Fatalf("part bytes = %q, want unchanged abc", got)
	}

	if truncErr := parts.Truncate(t.Context(), "missing", 5); truncErr == nil {
		t.Fatal("truncate of a missing non-empty part must report an error")
	}
}
