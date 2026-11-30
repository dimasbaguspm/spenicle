package httpcmd

import (
	"testing"

	"github.com/dimasbaguspm/spenicle/cmd/http/routes"
	"github.com/dimasbaguspm/spenicle/internal/constant"
)

// TestIrreversibleSetupIsRootOnly reads the table, which is the same source the
// OpenAPI document is generated from, so a route cannot be published with one
// group and mounted in another.
func TestIrreversibleSetupIsRootOnly(t *testing.T) {
	entry, found := lookup("POST /api/setup")
	if !found {
		t.Fatal("setup is not in the route table")
	}

	if entry.Group != routes.Root {
		t.Fatalf("setup is mounted in %q, want %q", entry.Group, routes.Root)
	}

	if entry.Scope != "" {
		t.Fatalf("setup carries the %q scope, so a token could reach it", entry.Scope)
	}
}

func TestCustomQueryWritesNeedWriteScope(t *testing.T) {
	tests := []struct {
		pattern string
		scope   string
	}{
		{pattern: "POST /api/analytics/custom", scope: constant.ScopeAnalyticsWrite},
		{pattern: "PATCH /api/analytics/custom/{ref}", scope: constant.ScopeAnalyticsWrite},
		{pattern: "GET /api/analytics/custom/{ref}", scope: constant.ScopeAnalyticsRead},
		{pattern: "GET /api/analytics/overview", scope: constant.ScopeAnalyticsRead},
	}

	for _, testCase := range tests {
		entry, found := lookup(testCase.pattern)
		if !found {
			t.Fatalf("%s is not in the route table", testCase.pattern)
		}

		if entry.Group != routes.Scoped {
			t.Fatalf("%s is mounted in %q, want %q", testCase.pattern, entry.Group, routes.Scoped)
		}

		if entry.Scope != testCase.scope {
			t.Fatalf("%s needs %q, want %q", testCase.pattern, entry.Scope, testCase.scope)
		}
	}
}

func lookup(pattern string) (Route, bool) {
	for _, entry := range Routes() {
		if entry.Pattern() == pattern {
			return entry, true
		}
	}

	return Route{}, false
}
