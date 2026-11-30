package list_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/common/list"
)

func TestClampLimit(t *testing.T) {
	tests := []struct {
		name string
		want int64
		got  int
	}{
		{name: "an absent limit takes the default", want: 0, got: list.DefaultLimit},
		{name: "a negative limit takes the default", want: -5, got: list.DefaultLimit},
		{name: "one row is a page", want: 1, got: 1},
		{name: "the default is itself", want: list.DefaultLimit, got: list.DefaultLimit},
		{name: "the ceiling is the ceiling", want: list.MaxLimit, got: list.MaxLimit},
		{name: "one above the ceiling is clamped", want: list.MaxLimit + 1, got: list.MaxLimit},
		{name: "a page nobody asked for is clamped", want: 100_000, got: list.MaxLimit},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			if got := list.ClampLimit(testCase.want); got != testCase.got {
				t.Fatalf("ClampLimit(%d) = %d, want %d", testCase.want, got, testCase.got)
			}
		})
	}
}

func TestPaginate(t *testing.T) {
	rows := func(count int) []string {
		out := make([]string, 0, count)
		for index := range count {
			out = append(out, "row-"+string(rune('a'+index)))
		}

		return out
	}

	refOf := func(row string) string { return row }

	tests := []struct {
		name     string
		rows     []string
		limit    int
		wantRows int
		wantMore bool
		wantNext string
	}{
		{
			name:     "an empty page says there is nothing more",
			rows:     rows(0),
			limit:    10,
			wantRows: 0,
			wantMore: false,
			wantNext: "",
		},
		{
			name:     "a short page says there is nothing more",
			rows:     rows(3),
			limit:    10,
			wantRows: 3,
			wantMore: false,
			wantNext: "",
		},
		{
			name:     "a page of exactly the limit says there is nothing more",
			rows:     rows(10),
			limit:    10,
			wantRows: 10,
			wantMore: false,
			wantNext: "",
		},
		{
			name:     "the extra row the query fetched is the cursor",
			rows:     rows(11),
			limit:    10,
			wantRows: 10,
			wantMore: true,
			wantNext: "row-j",
		},
		{
			name:     "a limit of zero has nowhere to point",
			rows:     rows(3),
			limit:    0,
			wantRows: 0,
			wantMore: true,
			wantNext: "",
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			page, meta := list.Paginate(testCase.rows, testCase.limit, refOf)

			if len(page) != testCase.wantRows {
				t.Fatalf("rows = %d, want %d", len(page), testCase.wantRows)
			}

			if meta.HasMore != testCase.wantMore {
				t.Fatalf("has_more = %v, want %v", meta.HasMore, testCase.wantMore)
			}

			if meta.NextCursor != testCase.wantNext {
				t.Fatalf("next_cursor = %q, want %q", meta.NextCursor, testCase.wantNext)
			}

			if meta.Limit != testCase.limit {
				t.Fatalf("limit = %d, want %d", meta.Limit, testCase.limit)
			}
		})
	}
}

func TestSplit(t *testing.T) {
	tests := []struct {
		name string
		raw  string
		want []string
	}{
		{name: "an empty value has no members", raw: "", want: nil},
		{name: "spaces are not members", raw: "   ", want: nil},
		{name: "one member", raw: "manual", want: []string{"manual"}},
		{name: "members are trimmed", raw: " manual , statement ", want: []string{"manual", "statement"}},
		{name: "empty members are dropped", raw: "manual,,statement,", want: []string{"manual", "statement"}},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			got := list.Split(testCase.raw)

			if len(got) != len(testCase.want) {
				t.Fatalf("Split(%q) = %v, want %v", testCase.raw, got, testCase.want)
			}

			for index := range got {
				if got[index] != testCase.want[index] {
					t.Fatalf("Split(%q) = %v, want %v", testCase.raw, got, testCase.want)
				}
			}
		})
	}
}

func TestSplitRefs(t *testing.T) {
	const ref = "0123456789abcdef0123456789abcdef"

	tests := []struct {
		name    string
		raw     string
		want    int
		wantErr bool
	}{
		{name: "an empty list has no refs", raw: ""},
		{name: "one ref", raw: ref, want: 1},
		{name: "two refs with spaces", raw: ref + " , " + ref, want: 2},
		{name: "empty members are dropped", raw: ref + ",,", want: 1},
		{name: "a member that is not a ref fails", raw: ref + ",nope", wantErr: true},
		{name: "a dashed uuid fails", raw: "01234567-89ab-cdef-0123-456789abcdef", wantErr: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			got, err := list.Params{Refs: testCase.raw}.SplitRefs()

			if (err != nil) != testCase.wantErr {
				t.Fatalf("SplitRefs(%q) err = %v, wantErr %v", testCase.raw, err, testCase.wantErr)
			}

			if len(got) != testCase.want {
				t.Fatalf("SplitRefs(%q) = %v, want %d members", testCase.raw, got, testCase.want)
			}
		})
	}
}

func TestWrite(t *testing.T) {
	tests := []struct {
		name  string
		items []string
		extra []map[string]any
		want  string
	}{
		{
			name:  "an empty page is a list, not null",
			items: nil,
			want:  `{"meta":{"limit":10,"has_more":false},"rows":[]}` + "\n",
		},
		{
			name:  "rows travel under the key the caller chose",
			items: []string{"a"},
			want:  `{"meta":{"limit":10,"has_more":false},"rows":["a"]}` + "\n",
		},
		{
			name:  "extra fields ride beside the envelope",
			items: []string{},
			extra: []map[string]any{{"total": 0}},
			want:  `{"meta":{"limit":10,"has_more":false},"rows":[],"total":0}` + "\n",
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()

			list.Write(recorder, "rows", testCase.items, list.Meta{Limit: 10}, testCase.extra...)

			if recorder.Code != http.StatusOK {
				t.Fatalf("status = %d, want 200", recorder.Code)
			}

			if got := recorder.Body.String(); got != testCase.want {
				t.Fatalf("body = %s, want %s", got, testCase.want)
			}
		})
	}
}
