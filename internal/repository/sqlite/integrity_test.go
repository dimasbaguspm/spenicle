package sqlite_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func TestOpenUsesFullSynchronous(t *testing.T) {
	store := newStore(t)

	var mode int
	if err := store.DB().QueryRowContext(t.Context(), `PRAGMA synchronous`).Scan(&mode); err != nil {
		t.Fatal(err)
	}
	if mode != 2 {
		t.Fatalf("synchronous = %d, want 2 (FULL)", mode)
	}
}

func TestIntegrityCheckPassesOnABalancedLedgerAndFindsDrift(t *testing.T) {
	tests := []struct {
		name    string
		corrupt func(store *sqlite.Store, day time.Time)
	}{
		{name: "clean ledger"},
		{
			name: "account balance cache drift",
			corrupt: func(store *sqlite.Store, _ time.Time) {
				if _, err := store.DB().ExecContext(t.Context(),
					`UPDATE accounts SET balance_minor = balance_minor + 1
					 WHERE name = 'Cash'`); err != nil {
					t.Fatal(err)
				}
			},
		},
		{
			name: "unbalanced posting",
			corrupt: func(store *sqlite.Store, _ time.Time) {
				if _, err := store.DB().ExecContext(t.Context(),
					`UPDATE postings SET amount_minor = amount_minor + 1
					 WHERE id = (SELECT id FROM postings ORDER BY id LIMIT 1)`); err != nil {
					t.Fatal(err)
				}
			},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			store := newStore(t)
			asset, expense := baseline(t, store)
			postCashEntry(t, store, time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC), 100, asset, expense)
			if tc.corrupt != nil {
				tc.corrupt(store, time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC))
			}

			err := store.IntegrityCheck(t.Context())
			if tc.corrupt == nil && err != nil {
				t.Fatalf("clean ledger rejected: %v", err)
			}
			if tc.corrupt != nil && err == nil {
				t.Fatal("integrity check missed the corrupt ledger")
			}
		})
	}
}
