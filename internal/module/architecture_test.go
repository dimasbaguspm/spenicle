package module_test

import (
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"strings"
	"testing"
)

func TestModulesDoNotImportEachOther(t *testing.T) {
	t.Parallel()

	var violations []string

	err := filepath.WalkDir(".", func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}

		if entry.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}

		file, parseErr := parser.ParseFile(token.NewFileSet(), path, nil, parser.ImportsOnly)
		if parseErr != nil {
			return parseErr
		}

		for _, spec := range file.Imports {
			imported := strings.Trim(spec.Path.Value, `"`)
			if strings.Contains(imported, "/internal/module/") {
				violations = append(violations, path+" imports "+imported)
			}
		}

		return nil
	})
	if err != nil {
		t.Fatalf("scan module imports: %v", err)
	}

	if len(violations) > 0 {
		t.Fatalf("modules may not import sibling modules; wire them at the handler:\n%s",
			strings.Join(violations, "\n"))
	}
}
