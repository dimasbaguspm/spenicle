package entity_test

import (
	"errors"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestPasswordHashRoundTrip(t *testing.T) {
	hash, err := entity.NewPasswordHash("Initial-password-123")
	if err != nil {
		t.Fatalf("hash: %v", err)
	}

	if !strings.HasPrefix(string(hash), "pbkdf2-sha256$600000$") {
		t.Fatalf("hash = %q, want the self-describing PBKDF2 envelope", hash)
	}

	if strings.Contains(string(hash), "Initial-password-123") {
		t.Fatal("the plaintext password must never be part of the hash")
	}

	if err := hash.Verify("Initial-password-123"); err != nil {
		t.Fatalf("the right password must verify: %v", err)
	}
}

func TestPasswordHashVerify(t *testing.T) {
	hash, err := entity.NewPasswordHash("Initial-password-123")
	if err != nil {
		t.Fatalf("hash: %v", err)
	}

	tests := []struct {
		name     string
		hash     entity.PasswordHash
		password string
		wantErr  bool
	}{
		{name: "the right password", hash: hash, password: "Initial-password-123"},
		{name: "a truncated password", hash: hash, password: "initial-password-12", wantErr: true},
		{name: "a blank password", hash: hash, password: "", wantErr: true},
		{name: "a foreign scheme", hash: "argon2id$1$2$3", password: "x", wantErr: true},
		{name: "a missing field", hash: "pbkdf2-sha256$600000$c2FsdA", password: "x", wantErr: true},
		{name: "an empty hash", hash: "", password: "x", wantErr: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.hash.Verify(testCase.password)
			if !testCase.wantErr {
				if err != nil {
					t.Fatalf("verify: %v", err)
				}

				return
			}

			if !errors.Is(err, entity.ErrPasswordMismatch) {
				t.Fatalf("err = %v, want ErrPasswordMismatch", err)
			}
		})
	}
}

func TestValidatePassword(t *testing.T) {
	tests := []struct {
		name     string
		password string
		wantErr  bool
	}{
		{name: "all four classes", password: "Twelve-ch4rs"},
		{name: "padded", password: "   Twelve-ch4rs   "},
		{name: "seven characters", password: "Tvelv-1", wantErr: true},
		{name: "no upper case", password: "twelve-ch4rs", wantErr: true},
		{name: "no lower case", password: "TWELVE-CH4RS", wantErr: true},
		{name: "no digit", password: "Twelve-chars", wantErr: true},
		{name: "no symbol", password: "Twelvech4rs1", wantErr: true},
		{name: "empty", password: "", wantErr: true},
		{name: "too long", password: "A1!" + strings.Repeat("a", 198), wantErr: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			err := entity.ValidatePassword(testCase.password)
			if !testCase.wantErr {
				if err != nil {
					t.Fatalf("validate: %v", err)
				}

				return
			}

			if !errors.Is(err, entity.ErrWeakPassword) {
				t.Fatalf("err = %v, want ErrWeakPassword", err)
			}
		})
	}
}
