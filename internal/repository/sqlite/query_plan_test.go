package sqlite_test

import (
	"path/filepath"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func TestHotQueriesUseTheirIndexes(t *testing.T) {
	t.Parallel()

	store, err := sqlite.New(t.Context(), sqlite.Config{
		Path: filepath.Join(t.TempDir(), "plan.db"),
	})
	if err != nil {
		t.Fatalf("open store: %v", err)
	}

	t.Cleanup(func() { _ = store.Close(t.Context()) })

	if migrateErr := sqlite.Migrate(t.Context(), store.DB()); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	cases := []struct {
		name  string
		query string
		index string
	}{
		{
			name: "entries by day",
			query: `SELECT id FROM entries
				WHERE occurred_on >= '2026-01-01' AND occurred_on <= '2026-12-31'
				ORDER BY occurred_on DESC, id DESC LIMIT 51`,
			index: "ix_entries_occurred",
		},
		{
			name: "postings by entry",
			query: `SELECT p.entry_ref FROM postings p
				JOIN accounts a ON a.ref = p.account_ref
				WHERE p.entry_ref IN ('00000000000000000000000000000000')
				ORDER BY p.entry_ref, p.id`,
			index: "ix_postings_entry_ref",
		},
		{
			name: "capture queue by status",
			query: `SELECT id FROM captures
				WHERE status = 'pending'
				ORDER BY received_at DESC, id DESC LIMIT 51`,
			index: "ix_captures_queue",
		},
		{
			name: "balances by account",
			query: `SELECT a.ref, COALESCE(SUM(p.base_amount_minor), 0)
				FROM accounts a
				LEFT JOIN postings p ON p.account_ref = a.ref
				GROUP BY a.ref`,
			index: "ix_postings_account_ref",
		},
		{
			name: "running balance by account",
			query: `SELECT e.ref, SUM(SUM(p.base_amount_minor)) OVER (
					ORDER BY e.occurred_on, e.id
					ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
				FROM postings p
				JOIN entries e ON e.ref = p.entry_ref
				WHERE p.account_ref = '00000000000000000000000000000000'
				GROUP BY e.id, e.ref, e.occurred_on, e.reversed_at, e.reversal_of_ref, e.reconciled_at`,
			index: "ix_postings_account_ref",
		},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			rows, queryErr := store.DB().QueryContext(t.Context(), "EXPLAIN QUERY PLAN "+testCase.query)
			if queryErr != nil {
				t.Fatalf("explain: %v", queryErr)
			}

			defer func() { _ = rows.Close() }()

			var details []string

			for rows.Next() {
				var (
					id, parent, unused int
					detail             string
				)
				if scanErr := rows.Scan(&id, &parent, &unused, &detail); scanErr != nil {
					t.Fatalf("scan plan: %v", scanErr)
				}

				details = append(details, detail)
			}

			if err := rows.Err(); err != nil {
				t.Fatalf("iterate plan: %v", err)
			}

			if !strings.Contains(strings.Join(details, " | "), testCase.index) {
				t.Fatalf("plan %v does not use %s", details, testCase.index)
			}
		})
	}
}
