package binding_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/binding"
)

type pageQuery struct {
	Cursor string `query:"cursor"`
	Limit  int64  `query:"limit"`
}

type filteredQuery struct {
	pageQuery

	Status string `query:"status"`
}

type plainQuery struct {
	Name   string    `query:"name"`
	Amount int64     `query:"amount"`
	Day    time.Time `query:"day"`
}

type taggedEmbed struct {
	pageQuery `query:"page"`
}

type stampedQuery struct {
	time.Time

	Ref string `query:"ref"`
}

func lookup(values map[string]string) func(string) (string, bool) {
	return func(name string) (string, bool) {
		raw, ok := values[name]

		return raw, ok
	}
}

func TestFill(t *testing.T) {
	tests := []struct {
		name   string
		values map[string]string
		check  func(t *testing.T, got *filteredQuery)
	}{
		{
			name:   "binds a promoted field through an embedded struct",
			values: map[string]string{"cursor": "abc", "limit": "10", "status": "active"},
			check: func(t *testing.T, got *filteredQuery) {
				t.Helper()

				if got.Cursor != "abc" || got.Limit != 10 || got.Status != "active" {
					t.Fatalf("got %q, %d and %q, want abc, 10 and active", got.Cursor, got.Limit, got.Status)
				}
			},
		},
		{
			name:   "leaves every field the lookup does not name",
			values: map[string]string{"cursor": "abc"},
			check: func(t *testing.T, got *filteredQuery) {
				t.Helper()

				if got.Limit != 0 || got.Status != "" {
					t.Fatalf("got limit %d and status %q, want 0 and empty", got.Limit, got.Status)
				}
			},
		},
		{
			name:   "walks an embedded value that carries no tag",
			values: map[string]string{"cursor": "abc", "limit": "7"},
			check: func(t *testing.T, got *filteredQuery) {
				t.Helper()

				if got.Cursor != "abc" || got.Limit != 7 {
					t.Fatalf("got %q and %d, want abc and 7", got.Cursor, got.Limit)
				}
			},
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			target := &filteredQuery{}
			if err := binding.Fill(target, "query", lookup(testCase.values)); err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			testCase.check(t, target)
		})
	}
}

func TestFillValues(t *testing.T) {
	tests := []struct {
		name    string
		values  map[string]string
		wantErr string
		check   func(t *testing.T, got *plainQuery)
	}{
		{
			name:   "binds a string, a minor-unit integer and a day",
			values: map[string]string{"name": "Coffee", "amount": "1250", "day": "2026-11-30"},
			check: func(t *testing.T, got *plainQuery) {
				t.Helper()

				if got.Name != "Coffee" || got.Amount != 1250 {
					t.Fatalf("got %q and %d, want Coffee and 1250", got.Name, got.Amount)
				}

				if !got.Day.Equal(time.Date(2026, 11, 30, 0, 0, 0, 0, time.UTC)) {
					t.Fatalf("got %s, want 2026-11-30", got.Day)
				}
			},
		},
		{
			name:    "refuses an amount that is not a minor-unit integer",
			values:  map[string]string{"amount": "12.50"},
			wantErr: `amount: "12.50" is not a minor-unit integer`,
		},
		{
			name:    "names the field once when the value is refused",
			values:  map[string]string{"day": "yesterday"},
			wantErr: `day: "yesterday" is not 2006-01-02`,
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			target := &plainQuery{}
			err := binding.Fill(target, "query", lookup(testCase.values))

			if testCase.wantErr != "" {
				if err == nil || err.Error() != testCase.wantErr {
					t.Fatalf("got %v, want %q", err, testCase.wantErr)
				}

				return
			}

			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			testCase.check(t, target)
		})
	}
}

func TestFillEmbedded(t *testing.T) {
	tests := []struct {
		name    string
		target  func() any
		values  map[string]string
		wantErr string
		check   func(t *testing.T, target any)
	}{
		{
			name:   "walks an embedded value that carries no tag",
			target: func() any { return &stampedQuery{} },
			values: map[string]string{"ref": "abc"},
			check: func(t *testing.T, target any) {
				t.Helper()

				got, ok := target.(*stampedQuery)
				if !ok {
					t.Fatalf("got %T, want *stampedQuery", target)
				}

				if got.Ref != "abc" {
					t.Fatalf("got %q, want abc", got.Ref)
				}
			},
		},
		{
			name:    "refuses an embedded struct that carries a tag",
			target:  func() any { return &taggedEmbed{} },
			values:  map[string]string{"page": "abc"},
			wantErr: "page: an embedded struct is bound by its fields, not by one parameter",
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			target := testCase.target()

			err := binding.Fill(target, "query", lookup(testCase.values))
			if testCase.wantErr != "" {
				if err == nil || err.Error() != testCase.wantErr {
					t.Fatalf("got %v, want %q", err, testCase.wantErr)
				}

				return
			}

			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			testCase.check(t, target)
		})
	}
}

func TestFillRefusesATargetThatIsNotAPointer(t *testing.T) {
	err := binding.Fill(filteredQuery{}, "query", lookup(nil))
	if err == nil || err.Error() != "bind target must be a pointer to a struct" {
		t.Fatalf("got %v, want %q", err, "bind target must be a pointer to a struct")
	}
}
