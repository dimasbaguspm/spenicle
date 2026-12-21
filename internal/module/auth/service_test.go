package auth_test

import (
	"crypto/pbkdf2"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"path/filepath"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type fixedClock struct{ at time.Time }

func (c fixedClock) Now() time.Time {
	if c.at.IsZero() {
		return time.Now().UTC()
	}

	return c.at
}

func newSealer(t *testing.T) *seal.AES {
	t.Helper()

	sealer, err := seal.New("0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	return sealer
}

func newService(t *testing.T) (*auth.Service, *sqlite.Store) {
	t.Helper()

	db, err := sqlite.Open(t.Context(), sqlite.Config{Path: filepath.Join(t.TempDir(), "auth.db")})
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	t.Cleanup(func() { _ = db.Close() })

	if migrateErr := sqlite.Migrate(t.Context(), db); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	store := sqlite.NewStore(db)

	return auth.New(store, newSealer(t), fixedClock{}), store
}

func seed(t *testing.T, service *auth.Service) {
	t.Helper()

	if _, adopted, err := service.AdoptLegacyPassword(t.Context(),
		cheapPasswordHash(t, "Initial-password-123")); err != nil || !adopted {
		t.Fatalf("seed: adopted=%v err=%v", adopted, err)
	}
}

// cheapPasswordHash keeps fixture logins at the real hash format without paying the production
// 600k-round PBKDF2 cost in every test; the stored cost is part of the format for that reason.
func cheapPasswordHash(t *testing.T, password string) entity.PasswordHash {
	t.Helper()

	salt := []byte("0123456789abcdef")

	key, err := pbkdf2.Key(sha256.New, password, salt, 1, 32)
	if err != nil {
		t.Fatalf("cheap hash: %v", err)
	}

	return entity.PasswordHash("pbkdf2-sha256$1$" +
		base64.RawStdEncoding.EncodeToString(salt) + "$" +
		base64.RawStdEncoding.EncodeToString(key))
}

func TestEnsureUser(t *testing.T) {
	tests := []struct {
		name     string
		password string
		wantUser bool
		wantErr  bool
	}{
		{name: "a password seeds the owner", password: "Initial-password-123", wantUser: true},
		{name: "an empty password seeds nothing", password: "", wantUser: false},
		{name: "a short password is refused", password: "short", wantErr: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			service, _ := newService(t)

			user, created, err := service.EnsureUser(t.Context(), testCase.password)
			if testCase.wantErr {
				if !errors.Is(err, entity.ErrWeakPassword) {
					t.Fatalf("err = %v, want ErrWeakPassword", err)
				}

				return
			}

			if err != nil {
				t.Fatalf("ensure: %v", err)
			}

			if created != testCase.wantUser {
				t.Fatalf("created = %v, want %v", created, testCase.wantUser)
			}

			if testCase.wantUser {
				assertSecondBootKeepsTheHash(t, service, user)
			}
		})
	}
}

// assertSecondBootKeepsTheHash is the rule that matters for an upgrade: the row
// keeps the password it was born with, so nobody is signed out by a restart.
func assertSecondBootKeepsTheHash(t *testing.T, service *auth.Service, first entity.User) {
	t.Helper()

	if !first.HasPassword() {
		t.Fatal("the seeded user must carry a password hash")
	}

	again, created, err := service.EnsureUser(t.Context(), "Another-password-456")
	if err != nil {
		t.Fatalf("ensure again: %v", err)
	}

	if created || again.PasswordHash != first.PasswordHash {
		t.Fatal("the second call must not create the owner or replace the hash")
	}
}

func TestAuthenticate(t *testing.T) {
	service, _ := newService(t)
	seed(t, service)

	tests := []struct {
		name     string
		password string
		wantErr  error
	}{
		{name: "the right password", password: "Initial-password-123"},
		{name: "a wrong password", password: "wrong-password-123", wantErr: entity.ErrPasswordMismatch},
		{name: "empty", password: "", wantErr: entity.ErrPasswordMismatch},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			_, err := service.Authenticate(t.Context(), testCase.password)
			if testCase.wantErr == nil {
				if err != nil {
					t.Fatalf("authenticate: %v", err)
				}

				return
			}

			if !errors.Is(err, testCase.wantErr) {
				t.Fatalf("err = %v, want %v", err, testCase.wantErr)
			}
		})
	}
}

func TestSignInAndVerify(t *testing.T) {
	service, _ := newService(t)
	seed(t, service)

	session, credential, err := service.SignIn(t.Context(), "Initial-password-123",
		auth.Device{UserAgent: "firefox", IP: "10.0.0.1"})
	if err != nil {
		t.Fatalf("sign in: %v", err)
	}

	if credential == "" {
		t.Fatal("a sign in must hand out a credential exactly once")
	}

	if session.CredentialHash == credential {
		t.Fatal("the stored row must not hold the plaintext credential")
	}

	verification, err := service.Verify(t.Context(), credential)
	if err != nil || !verification.Found {
		t.Fatalf("the issued credential must verify: found=%v err=%v", verification.Found, err)
	}

	if verification.Session.Ref != session.Ref {
		t.Fatalf("verified session = %q, want %q", verification.Session.Ref, session.Ref)
	}

	if verification, err := service.Verify(t.Context(), "not-a-credential"); err != nil || verification.Found {
		t.Fatalf("an unknown credential must not verify: found=%v err=%v", verification.Found, err)
	}
}

func TestSignInRefusesTheWrongPassword(t *testing.T) {
	service, _ := newService(t)
	seed(t, service)

	if _, _, err := service.SignIn(t.Context(), "wrong-password-123", auth.Device{}); err == nil {
		t.Fatal("a wrong password must not start a session")
	}
}

func TestRevokeEndsOneDevice(t *testing.T) {
	service, _ := newService(t)
	seed(t, service)

	laptop, laptopCredential, err := service.Issue(t.Context(), auth.Device{UserAgent: "laptop"})
	if err != nil {
		t.Fatalf("issue laptop: %v", err)
	}

	phone, phoneCredential, err := service.Issue(t.Context(), auth.Device{UserAgent: "phone"})
	if err != nil {
		t.Fatalf("issue phone: %v", err)
	}

	if _, revokeErr := service.Revoke(t.Context(), laptop.Ref); revokeErr != nil {
		t.Fatalf("revoke: %v", revokeErr)
	}

	for _, device := range []struct {
		name       string
		credential string
		wantFound  bool
	}{
		{name: "the revoked laptop", credential: laptopCredential},
		{name: "the phone", credential: phoneCredential, wantFound: true},
	} {
		if verification, verifyErr := service.Verify(t.Context(), device.credential); verifyErr != nil ||
			verification.Found != device.wantFound {
			t.Fatalf("%s: found=%v err=%v", device.name, verification.Found, verifyErr)
		}
	}

	if _, unknownErr := service.Revoke(t.Context(), uuid.New()); !errors.Is(
		unknownErr, entity.ErrNotFound) {
		t.Fatalf("revoking an unknown session must answer ErrNotFound, got %v", unknownErr)
	}

	sessions, err := service.List(t.Context(), entity.SessionFilter{})
	if err != nil {
		t.Fatalf("list: %v", err)
	}

	if len(sessions) != 2 {
		t.Fatalf("the listing keeps both rows for the journal, got %d", len(sessions))
	}

	if sessions[0].Ref != phone.Ref || sessions[1].Ref != laptop.Ref {
		t.Fatal("the newest device must be listed first")
	}
}

func TestSetPasswordSignsEveryDeviceOut(t *testing.T) {
	service, _ := newService(t)
	seed(t, service)

	_, firstCredential, err := service.Issue(t.Context(), auth.Device{})
	if err != nil {
		t.Fatalf("issue: %v", err)
	}

	_, secondCredential, err := service.Issue(t.Context(), auth.Device{})
	if err != nil {
		t.Fatalf("issue: %v", err)
	}

	if _, err := service.SetPassword(t.Context(), "Initial-password-123", "My-own-password-456"); err != nil {
		t.Fatalf("change: %v", err)
	}

	for name, credential := range map[string]string{"first": firstCredential, "second": secondCredential} {
		if verification, err := service.Verify(t.Context(), credential); err != nil || verification.Found {
			t.Fatalf("%s session survived a password change: found=%v err=%v", name, verification.Found, err)
		}
	}

	if _, err := service.Authenticate(t.Context(), "Initial-password-123"); !errors.Is(
		err, entity.ErrPasswordMismatch) {
		t.Fatalf("the old password must stop working, got %v", err)
	}

	if _, err := service.Authenticate(t.Context(), "My-own-password-456"); err != nil {
		t.Fatalf("the new password must work: %v", err)
	}
}

func TestSetPasswordRefusesAShortOne(t *testing.T) {
	service, _ := newService(t)
	seed(t, service)

	if _, err := service.SetPassword(t.Context(), "Initial-password-123", "short"); !errors.Is(
		err, entity.ErrWeakPassword) {
		t.Fatalf("a short password must be refused, got %v", err)
	}
}

func TestVerifyRefusesAnExpiredSession(t *testing.T) {
	service, store := newService(t)
	seed(t, service)

	_, credential, err := service.Issue(t.Context(), auth.Device{})
	if err != nil {
		t.Fatalf("issue: %v", err)
	}

	expired := auth.New(store, newSealer(t), fixedClock{at: time.Now().UTC().Add(auth.SessionTTL + time.Hour)})

	if verification, err := expired.Verify(t.Context(), credential); err != nil || verification.Found {
		t.Fatalf("an expired session must not verify: found=%v err=%v", verification.Found, err)
	}
}

func TestVerifyReportsWhenTheSessionSlides(t *testing.T) {
	service, store := newService(t)
	seed(t, service)

	now := time.Now().UTC()
	clocked := auth.New(store, newSealer(t), fixedClock{at: now})

	_, credential, err := clocked.Issue(t.Context(), auth.Device{})
	if err != nil {
		t.Fatalf("issue: %v", err)
	}

	first, err := clocked.Verify(t.Context(), credential)
	if err != nil || !first.Found || !first.Refreshed {
		t.Fatalf("the first verify must slide the untouched session: found=%v refreshed=%v err=%v",
			first.Found, first.Refreshed, err)
	}

	second, err := clocked.Verify(t.Context(), credential)
	if err != nil || !second.Found || second.Refreshed {
		t.Fatalf("a fresh touch must not slide again: found=%v refreshed=%v err=%v",
			second.Found, second.Refreshed, err)
	}

	later := auth.New(store, newSealer(t), fixedClock{at: now.Add(auth.TouchInterval + time.Minute)})

	third, err := later.Verify(t.Context(), credential)
	if err != nil || !third.Found || !third.Refreshed {
		t.Fatalf("a stale touch must slide again: found=%v refreshed=%v err=%v",
			third.Found, third.Refreshed, err)
	}
}

func TestAdoptLegacyPasswordKeepsTheOldPasswordWorking(t *testing.T) {
	service, _ := newService(t)

	legacy := cheapPasswordHash(t, "Initial-password-123")

	if _, adopted, adoptErr := service.AdoptLegacyPassword(t.Context(), legacy); adoptErr != nil ||
		!adopted {
		t.Fatalf("adopt: adopted=%v err=%v", adopted, adoptErr)
	}

	if _, authErr := service.Authenticate(t.Context(), "Initial-password-123"); authErr != nil {
		t.Fatalf("the password the instance was claimed with must keep working: %v", authErr)
	}

	other := cheapPasswordHash(t, "Another-password-456")

	if _, adopted, adoptErr := service.AdoptLegacyPassword(t.Context(), other); adoptErr != nil ||
		adopted {
		t.Fatalf("a claimed instance must refuse a second adoption: adopted=%v err=%v", adopted, adoptErr)
	}

	if _, authErr := service.Authenticate(t.Context(), "Another-password-456"); !errors.Is(
		authErr, entity.ErrPasswordMismatch) {
		t.Fatalf("the second hash must not be adopted, got %v", authErr)
	}
}

func TestListPagesWithACursor(t *testing.T) {
	service, _ := newService(t)
	seed(t, service)

	refs := make([]string, 0, 3)

	for range 3 {
		session, _, err := service.Issue(t.Context(), auth.Device{})
		if err != nil {
			t.Fatalf("issue: %v", err)
		}

		refs = append(refs, session.Ref)
	}

	// newest first, and one row past the limit on purpose: that is how the handler learns
	// there is another page, so the store answers limit+1 and `list.Paginate` trims it
	tests := []struct {
		name   string
		filter entity.SessionFilter
		want   []string
	}{
		{name: "the first page", filter: entity.SessionFilter{Limit: 2}, want: []string{refs[2], refs[1], refs[0]}},
		{name: "one row a page", filter: entity.SessionFilter{Limit: 1}, want: []string{refs[2], refs[1]}},
		{
			name:   "after the second row",
			filter: entity.SessionFilter{Cursor: refs[1], Limit: 2},
			want:   []string{refs[0]},
		},
		{name: "past the last row", filter: entity.SessionFilter{Cursor: refs[0], Limit: 2}},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			sessions, err := service.List(t.Context(), testCase.filter)
			if err != nil {
				t.Fatalf("list: %v", err)
			}

			if len(sessions) != len(testCase.want) {
				t.Fatalf("got %d sessions, want %d", len(sessions), len(testCase.want))
			}

			for index, session := range sessions {
				if session.Ref != testCase.want[index] {
					t.Fatalf("row %d = %q, want %q", index, session.Ref, testCase.want[index])
				}
			}
		})
	}
}
