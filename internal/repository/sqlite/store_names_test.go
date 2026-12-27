package sqlite_test

import (
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestNamesAreTrimmedOnWrite(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()

	payee, err := store.CreatePayee(ctx, entity.Payee{Name: "  Mechin Petshop  "})
	if err != nil {
		t.Fatalf("create payee: %v", err)
	}
	requireEqual(t, "created payee name", payee.Name, "Mechin Petshop")

	payee.Name = " Zukaria "
	updated, err := store.UpdatePayee(ctx, payee)
	if err != nil {
		t.Fatalf("update payee: %v", err)
	}
	requireEqual(t, "updated payee name", updated.Name, "Zukaria")

	account, err := store.CreateAccountWithParent(
		ctx, "  Biaya Admin  ", constant.AccountKindExpense, "IDR", "", "",
	)
	if err != nil {
		t.Fatalf("create account: %v", err)
	}
	requireEqual(t, "created account name", account.Name, "Biaya Admin")

	account.Name = " Biaya Admin Lain "
	updatedAccount, err := store.UpdateAccount(ctx, account)
	if err != nil {
		t.Fatalf("update account: %v", err)
	}
	requireEqual(t, "updated account name", updatedAccount.Name, "Biaya Admin Lain")
}
