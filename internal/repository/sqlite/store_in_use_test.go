package sqlite_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func TestUpdateAccountRefusesUnsafeArchiveOrRename(t *testing.T) {
	tests := []struct {
		name      string
		setup     func(t *testing.T, store *sqlite.Store) entity.Account
		mutate    func(account *entity.Account)
		wantInUse bool
	}{
		{
			name: "renaming Unsorted is refused",
			setup: func(t *testing.T, store *sqlite.Store) entity.Account {
				t.Helper()
				return createAccountNamed(t, store, constant.SeedExpenseAccount, constant.AccountKindExpense)
			},
			mutate:    func(account *entity.Account) { account.Name = "Other" },
			wantInUse: true,
		},
		{
			name: "archiving Unsorted with a zero balance is allowed",
			setup: func(t *testing.T, store *sqlite.Store) entity.Account {
				t.Helper()
				return createAccountNamed(t, store, constant.SeedExpenseAccount, constant.AccountKindExpense)
			},
			mutate: archiveAccount,
		},
		{
			name: "archiving Unsorted with money on it is refused",
			setup: func(t *testing.T, store *sqlite.Store) entity.Account {
				t.Helper()
				asset := createAccountNamed(t, store, "Cash", constant.AccountKindAsset)
				unsorted := createAccountNamed(
					t, store, constant.SeedExpenseAccount, constant.AccountKindExpense,
				)
				postCashEntry(t, store, time.Date(2026, 4, 1, 0, 0, 0, 0, time.UTC),
					1000, asset, unsorted)

				return unsorted
			},
			mutate:    archiveAccount,
			wantInUse: true,
		},
		{
			name: "archiving an account used by an active rule is refused",
			setup: func(t *testing.T, store *sqlite.Store) entity.Account {
				t.Helper()
				asset, _ := baseline(t, store)
				seedRecurring(t, store, asset.Ref, "Landlord", "2026-04-01", nil)
				return asset
			},
			mutate:    archiveAccount,
			wantInUse: true,
		},
		{
			name: "archiving an account used by a paused rule is refused",
			setup: func(t *testing.T, store *sqlite.Store) entity.Account {
				t.Helper()
				asset, _ := baseline(t, store)
				rule := seedRecurring(t, store, asset.Ref, "Landlord", "2026-04-01", nil)
				rule = readRecurring(t, store, rule.Ref)
				rule.State = constant.RecurringStatePaused
				if _, err := store.UpdateRecurring(t.Context(), rule); err != nil {
					t.Fatalf("pause rule: %v", err)
				}
				return asset
			},
			mutate:    archiveAccount,
			wantInUse: true,
		},
		{
			name: "archiving an account used only by an ended rule is allowed",
			setup: func(t *testing.T, store *sqlite.Store) entity.Account {
				t.Helper()
				asset, _ := baseline(t, store)
				rule := seedRecurring(t, store, asset.Ref, "Landlord", "2026-04-01", nil)
				if err := store.EndRecurring(t.Context(), rule.Ref); err != nil {
					t.Fatalf("end rule: %v", err)
				}
				return asset
			},
			mutate: archiveAccount,
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			store := newStore(t)
			account := testCase.setup(t, store)
			testCase.mutate(&account)

			_, err := store.UpdateAccount(t.Context(), account)
			if testCase.wantInUse {
				requireError(t, err, entity.ErrInUse)

				return
			}

			if err != nil {
				t.Fatalf("update account: %v", err)
			}
		})
	}
}

func TestUpdatePayeeRefusesArchiveWhenUsedByRecurringRule(t *testing.T) {
	tests := []struct {
		name      string
		endRule   bool
		wantInUse bool
	}{
		{name: "an active rule blocks the archive", wantInUse: true},
		{name: "an ended rule no longer blocks the archive", endRule: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			store := newStore(t)
			asset, _ := baseline(t, store)
			rule := seedRecurring(t, store, asset.Ref, "Landlord", "2026-04-01", nil)

			if testCase.endRule {
				if err := store.EndRecurring(t.Context(), rule.Ref); err != nil {
					t.Fatalf("end rule: %v", err)
				}
			}

			payee, found, err := store.PayeeByRef(t.Context(), rule.PayeeRef)
			if err != nil || !found {
				t.Fatalf("read payee: found=%v err=%v", found, err)
			}

			now := time.Now().UTC()
			payee.ArchivedAt = &now

			_, err = store.UpdatePayee(t.Context(), payee)
			if testCase.wantInUse {
				requireError(t, err, entity.ErrInUse)

				return
			}

			if err != nil {
				t.Fatalf("update payee: %v", err)
			}
		})
	}
}

func archiveAccount(account *entity.Account) {
	now := time.Now().UTC()
	account.ArchivedAt = &now
}
