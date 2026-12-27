package sqlite_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func TestMergePayeesCanRelabelEntryHistory(t *testing.T) {
	tests := []struct {
		name         string
		relabel      bool
		wantPayeeRef func(from, into entity.Payee) string
	}{
		{
			name:         "entries keep the source payee by default",
			wantPayeeRef: func(from, _ entity.Payee) string { return from.Ref },
		},
		{
			name:         "relabel moves entry history to the survivor",
			relabel:      true,
			wantPayeeRef: func(_, into entity.Payee) string { return into.Ref },
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			store := newStore(t)
			asset, coffee := baseline(t, store)
			from := createPayeeNamed(t, store, "Indomaret")
			into := createPayeeNamed(t, store, "INDOMARET")

			day := time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC)
			entry := postPayeeEntry(t, store, day, 100, asset, coffee, from.Ref)

			moved, err := store.MergePayees(t.Context(), from, into, testCase.relabel)
			if err != nil {
				t.Fatalf("merge payees: %v", err)
			}

			wantMoved := 0
			if testCase.relabel {
				wantMoved = 1
			}

			if moved != wantMoved {
				t.Fatalf("moved = %d, want %d", moved, wantMoved)
			}

			updated, found, err := store.EntryByRef(t.Context(), entry.Ref)
			if err != nil || !found {
				t.Fatalf("read entry: found=%v err=%v", found, err)
			}

			if updated.PayeeRef != testCase.wantPayeeRef(from, into) {
				t.Fatalf("payee_ref = %q, want %q",
					updated.PayeeRef, testCase.wantPayeeRef(from, into))
			}
		})
	}
}

func createPayeeNamed(t *testing.T, store *sqlite.Store, name string) entity.Payee {
	t.Helper()

	payee, err := store.CreatePayee(t.Context(), entity.Payee{Name: name})
	if err != nil {
		t.Fatalf("create payee %q: %v", name, err)
	}

	return payee
}

func postPayeeEntry(
	t *testing.T,
	store *sqlite.Store,
	day time.Time,
	amount int64,
	asset, expense entity.Account,
	payeeRef string,
) entity.Entry {
	t.Helper()

	entry, err := entity.NewEntry(entity.Entry{
		OccurredOn: day,
		PayeeRef:   payeeRef,
		Currency:   "IDR",
		Source:     constant.EntrySourceManual,
		Postings: []entity.Posting{
			{AccountRef: asset.Ref, AmountMinor: -amount, BaseAmountMinor: -amount},
			{AccountRef: expense.Ref, AmountMinor: amount, BaseAmountMinor: amount},
		},
	})
	if err != nil {
		t.Fatalf("new entry: %v", err)
	}

	saved, err := store.InsertEntry(t.Context(), entry)
	if err != nil {
		t.Fatalf("insert entry: %v", err)
	}

	return saved
}
