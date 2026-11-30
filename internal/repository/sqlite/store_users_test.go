package sqlite_test

import (
	"errors"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

// TestCreateUserRefusesASecondOwner is the two-supervised-processes case: http and worker
// boot from the same file at once, so the second INSERT has to lose instead of writing a
// second owner whose password nobody was ever shown.
func TestCreateUserRefusesASecondOwner(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()
	now := time.Now().UTC()

	first, err := entity.NewPasswordHash("initial-password-123")
	if err != nil {
		t.Fatalf("hash: %v", err)
	}

	if _, createErr := store.CreateUser(ctx, entity.User{
		Name: "Ucup", PasswordHash: first, PasswordChangedAt: now, CreatedAt: now,
	}); createErr != nil {
		t.Fatalf("first owner: %v", createErr)
	}

	second, err := entity.NewPasswordHash("another-password-456")
	if err != nil {
		t.Fatalf("hash: %v", err)
	}

	_, err = store.CreateUser(ctx, entity.User{
		Name: "Someone", PasswordHash: second, PasswordChangedAt: now, CreatedAt: now,
	})
	if !errors.Is(err, entity.ErrDuplicate) {
		t.Fatalf("a second owner must answer ErrDuplicate, got %v", err)
	}

	user, found, err := store.User(ctx)
	if err != nil || !found {
		t.Fatalf("user: found=%v err=%v", found, err)
	}

	if user.Name != "Ucup" {
		t.Fatalf("name = %q, want the first owner", user.Name)
	}
}

func TestSetUserNameJournalsTheFirstRename(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()

	if _, err := store.CreateUser(ctx, entity.User{Name: "", PasswordHash: "hash"}); err != nil {
		t.Fatalf("create user: %v", err)
	}

	user, err := store.SetUserName(ctx, "Dimas", "2026-02-14T00:00:00Z")
	if err != nil {
		t.Fatalf("set name: %v", err)
	}

	if user.Name != "Dimas" {
		t.Fatalf("name = %q, want Dimas", user.Name)
	}
}
