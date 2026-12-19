package httpcmd

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/dimasbaguspm/spenicle/cmd/http/middlewares"
	"github.com/dimasbaguspm/spenicle/cmd/http/routes"
	"github.com/dimasbaguspm/spenicle/internal/common/access"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestRouteGuardsMatchTheTable(t *testing.T) {
	entries := Routes()
	if len(entries) == 0 {
		t.Fatal("the route table is empty")
	}

	for _, entry := range entries {
		t.Run(entry.Pattern(), func(t *testing.T) {
			switch entry.Group {
			case routes.Public:
				if entry.Scope != "" {
					t.Fatalf("public route carries scope %q", entry.Scope)
				}
			case routes.Root:
				if entry.Scope != "" {
					t.Fatalf("root-only route carries scope %q", entry.Scope)
				}

				guard := middlewares.RequireRoot()
				assertGuard(t, guard, access.From{Root: true}, http.StatusOK, true)
				assertGuard(t, guard, access.From{Scopes: []string{
					constant.ScopeAdmin, constant.ScopeAll,
				}}, http.StatusForbidden, false)
			case routes.Scoped:
				if entry.Scope == "" || !entity.KnownScope(entry.Scope) {
					t.Fatalf("scoped route carries unknown or empty scope %q", entry.Scope)
				}

				guard := middlewares.RequireScope(entry.Scope, entry.Pattern())
				assertGuard(t, guard, access.From{Root: true}, http.StatusOK, true)
				assertGuard(t, guard, access.From{Scopes: []string{entry.Scope}}, http.StatusOK, true)
				assertGuard(t, guard, access.From{Scopes: []string{constant.ScopeAdmin}}, http.StatusOK, true)
				assertGuard(t, guard, access.From{Scopes: []string{constant.ScopeAll}}, http.StatusOK, true)
				assertGuard(t, guard, access.From{}, http.StatusForbidden, false)
				assertGuard(t, guard, access.From{Scopes: []string{"unrelated:read"}}, http.StatusForbidden, false)
			default:
				t.Fatalf("unknown route group %q", entry.Group)
			}
		})
	}
}

func assertGuard(
	t *testing.T,
	guard middlewares.Middleware,
	from access.From,
	wantStatus int,
	wantNext bool,
) {
	t.Helper()

	called := false
	next := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		called = true
		w.WriteHeader(http.StatusOK)
	})
	request := httptest.NewRequest(http.MethodGet, "/guard-test", http.NoBody)
	request = request.WithContext(access.With(request.Context(), from))
	recorder := httptest.NewRecorder()

	guard(next).ServeHTTP(recorder, request)

	if recorder.Code != wantStatus {
		t.Fatalf("status = %d, want %d (body %s)", recorder.Code, wantStatus, recorder.Body.String())
	}

	if called != wantNext {
		t.Fatalf("next called = %v, want %v", called, wantNext)
	}
}
