package config_test

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestManagerCreatesIsolatedDatabasesWithSharedOwner(t *testing.T) {
	clearEnv(t)
	t.Setenv(config.EnvAppSecret, "0123456789abcdef")
	t.Chdir(t.TempDir())

	manager, err := config.StartManager(t.Context(), "spenicle-test")
	if err != nil {
		t.Fatalf("start manager: %v", err)
	}
	defer manager.Close(t.Context())

	defaults := manager.DefaultProcess()
	source, found, userErr := defaults.Auth.User(t.Context())
	if userErr != nil || !found {
		t.Fatalf("default owner: found=%v err=%v", found, userErr)
	}

	if createErr := manager.Create(t.Context(), "business", "EUR", "UTC"); createErr != nil {
		t.Fatalf("create business: %v", createErr)
	}

	assertDatabaseListed(t, manager)
	business := assertFreshDatabaseTree(t, manager, source)
	assertSessionIsolated(t, manager, defaults, business)
	assertPasswordSynced(t, manager, defaults, business)
	assertCreateRefused(t, manager)
}

func assertDatabaseListed(t *testing.T, manager *config.Manager) {
	t.Helper()

	names, err := manager.List(t.Context())
	if err != nil {
		t.Fatalf("list: %v", err)
	}

	if len(names) != 2 || names[0] != config.DefaultDatabase || names[1] != "business" {
		t.Fatalf("names = %v, want [default business]", names)
	}
}

func assertFreshDatabaseTree(
	t *testing.T,
	manager *config.Manager,
	source entity.User,
) *config.Process {
	t.Helper()

	business, err := manager.Process(t.Context(), "business")
	if err != nil {
		t.Fatalf("open business: %v", err)
	}

	path := filepath.Join(config.DataDir, config.DatabasesDirName, "business", config.DefaultDBFile)
	if _, statErr := os.Stat(path); statErr != nil {
		t.Fatalf("business database file %s: %v", path, statErr)
	}

	copied, found, userErr := business.Auth.User(t.Context())
	if userErr != nil || !found {
		t.Fatalf("copied owner: found=%v err=%v", found, userErr)
	}

	if copied.Ref != source.Ref || copied.PasswordHash != source.PasswordHash || copied.Name != source.Name {
		t.Fatalf("owner copy differs: %+v vs %+v", copied, source)
	}

	settings, settingsErr := business.Settings.Load(t.Context())
	if settingsErr != nil {
		t.Fatalf("business settings: %v", settingsErr)
	}

	if settings.BaseCurrency != "EUR" {
		t.Fatalf("business currency = %q, want EUR", settings.BaseCurrency)
	}

	return business
}

func assertSessionIsolated(
	t *testing.T,
	manager *config.Manager,
	defaults, business *config.Process,
) {
	t.Helper()

	credential, err := manager.IssueSession(t.Context(), "business", struct {
		UserAgent string
		IP        string
	}{UserAgent: "test", IP: "127.0.0.1"})
	if err != nil {
		t.Fatalf("issue business session: %v", err)
	}

	if verification, verifyErr := business.Auth.Verify(t.Context(), credential); verifyErr != nil || !verification.Found {
		t.Fatalf("business session verify: ok=%v err=%v", verification.Found, verifyErr)
	}

	if verification, verifyErr := defaults.Auth.Verify(t.Context(), credential); verifyErr != nil || verification.Found {
		t.Fatalf("default accepted business session: ok=%v err=%v", verification.Found, verifyErr)
	}
}

func assertPasswordSynced(
	t *testing.T,
	manager *config.Manager,
	defaults, business *config.Process,
) {
	t.Helper()

	hash, err := entity.NewPasswordHash("NewPass123!")
	if err != nil {
		t.Fatalf("hash: %v", err)
	}

	if _, err := defaults.Store.SetUserPassword(t.Context(), hash, time.Now().UTC()); err != nil {
		t.Fatalf("set default password: %v", err)
	}

	if syncErr := manager.SyncPassword(t.Context(), config.DefaultDatabase, hash); syncErr != nil {
		t.Fatalf("sync password: %v", syncErr)
	}

	if _, authErr := business.Auth.Authenticate(t.Context(), "NewPass123!"); authErr != nil {
		t.Fatalf("business authenticate new password: %v", authErr)
	}
}

func assertCreateRefused(t *testing.T, manager *config.Manager) {
	t.Helper()

	if err := manager.Create(t.Context(), "business", "USD", "UTC"); !errors.Is(err, entity.ErrDatabaseExists) {
		t.Fatalf("duplicate create err = %v, want ErrDatabaseExists", err)
	}

	if err := manager.Create(t.Context(), "bad name", "USD", "UTC"); !errors.Is(err, entity.ErrInvalidDatabaseName) {
		t.Fatalf("invalid create err = %v, want ErrInvalidDatabaseName", err)
	}

	if _, err := manager.Process(t.Context(), "missing"); !errors.Is(err, entity.ErrDatabaseNotFound) {
		t.Fatalf("missing process err = %v, want ErrDatabaseNotFound", err)
	}
}
