package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestBindQueryFillsThePageAnEmbeddedStructCarries(t *testing.T) {
	r := httptest.NewRequestWithContext(t.Context(), http.MethodGet,
		"/api/exports?cursor=0123456789abcdef0123456789abcdef&limit=10&status=ready&format=json", nil)

	var request exportListRequest

	if err := bindQuery(r, &request); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if request.Cursor != "0123456789abcdef0123456789abcdef" || request.Limit != 10 {
		t.Fatalf("got cursor %q and limit %d, want the cursor and 10", request.Cursor, request.Limit)
	}

	if request.Status != "ready" || request.Format != "json" {
		t.Fatalf("got status %q and format %q, want ready and json", request.Status, request.Format)
	}
}

func TestBindQueryRefusesALimitAboveTheCeiling(t *testing.T) {
	tests := []struct {
		name   string
		target func() any
	}{
		{name: "the shared page", target: func() any { return &pageQuery{} }},
		{name: "a page beside its own filters", target: func() any { return &exportListRequest{} }},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			r := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/sessions?limit=201", nil)

			if err := bindQuery(r, testCase.target()); err == nil {
				t.Fatal("limit 201 was accepted, want the lte=200 rule to refuse it")
			}
		})
	}
}
