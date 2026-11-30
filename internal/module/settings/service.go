package settings

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository"
)

const settingsCacheTTL = time.Hour

type cachedSettings struct {
	value     entity.Settings
	expiresAt time.Time
}

type Service struct {
	store  repository.System
	sealer seal.Sealer
	clock  TimeSource

	cacheMu sync.RWMutex
	cache   cachedSettings
}

type TimeSource interface{ Now() time.Time }

func New(store repository.System, sealer seal.Sealer, clock TimeSource) *Service {
	return &Service{store: store, sealer: sealer, clock: clock}
}

var _ Contract = (*Service)(nil)

func (s *Service) Load(ctx context.Context) (entity.Settings, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.Load")
	defer endSpan()

	settings, _, err := s.cachedLoad(ctx)

	return settings, err
}

func (s *Service) BaseCurrency(ctx context.Context) (string, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.BaseCurrency")
	defer endSpan()

	settings, err := s.Load(ctx)
	if err != nil {
		return "", err
	}

	return settings.BaseCurrency, nil
}

func (s *Service) EnsureInitial(ctx context.Context, timezone string) (entity.Settings, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.EnsureInitial")
	defer endSpan()

	settings, exists, err := s.cachedLoad(ctx)
	if err != nil {
		return entity.Settings{}, false, err
	}

	if exists {
		return settings, false, nil
	}

	settings = entity.DefaultSettings()

	if trimmed := strings.TrimSpace(timezone); trimmed != "" {
		settings.Timezone = trimmed
	}

	created, err := s.create(ctx, settings)
	if err != nil {
		return entity.Settings{}, false, err
	}

	if !created {
		stored, _, loadErr := s.cachedLoad(ctx)
		if loadErr != nil {
			return entity.Settings{}, false, loadErr
		}

		return stored, false, nil
	}

	return settings, true, nil
}

// MigratePassword answers the hash an older build kept inside the sealed settings
// row and rewrites that row without it. A build that has already moved the hash
// answers nothing, so this runs on every boot and changes something once.
func (s *Service) MigratePassword(ctx context.Context) (entity.PasswordHash, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.MigratePassword")
	defer endSpan()

	raw, found, err := s.store.Setting(ctx, constant.SettingAppSettings)
	if err != nil || !found {
		return "", false, err
	}

	plain, err := s.sealer.Open(ctx, raw)
	if err != nil {
		return "", false, fmt.Errorf("open settings: %w", err)
	}

	var legacy struct {
		PasswordHash string `json:"password_hash"`
	}

	if decodeErr := json.Unmarshal(plain, &legacy); decodeErr != nil {
		return "", false, fmt.Errorf("decode settings: %w", decodeErr)
	}

	if legacy.PasswordHash == "" {
		return "", false, nil
	}

	settings, err := s.Load(ctx)
	if err != nil {
		return "", false, err
	}

	sealed, err := s.encode(ctx, settings)
	if err != nil {
		return "", false, err
	}

	if err := s.store.SetSetting(ctx, constant.SettingAppSettings, sealed); err != nil {
		return "", false, fmt.Errorf("store settings: %w", err)
	}

	s.InvalidateCache()

	return entity.PasswordHash(legacy.PasswordHash), true, nil
}

func (s *Service) Setup(
	ctx context.Context,
	name, password, code string,
	accounts []entity.OpeningAccount,
) (entity.Settings, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.Setup")
	defer endSpan()

	if err := entity.ValidateName(name); err != nil {
		return entity.Settings{}, err
	}

	hash, err := entity.NewPasswordHash(strings.TrimSpace(password))
	if err != nil {
		return entity.Settings{}, err
	}

	expectedSettings, _, err := s.store.Setting(ctx, constant.SettingAppSettings)
	if err != nil {
		return entity.Settings{}, err
	}

	settings, err := s.Load(ctx)
	if err != nil {
		return entity.Settings{}, err
	}

	location, err := time.LoadLocation(settings.Timezone)
	if err != nil {
		return entity.Settings{}, fmt.Errorf("load setup timezone: %w", err)
	}

	now := s.clock.Now().In(location)
	occurredOn := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, location)

	setup, err := entity.NewSetup(code, accounts, occurredOn)
	if err != nil {
		return entity.Settings{}, err
	}

	settings.BaseCurrency = setup.BaseCurrency

	sealed, err := s.encode(ctx, settings)
	if err != nil {
		return entity.Settings{}, err
	}

	if err := s.store.CompleteSetup(ctx, setup, expectedSettings, sealed,
		strings.TrimSpace(name), hash); err != nil {
		return entity.Settings{}, err
	}

	s.InvalidateCache()

	return settings, nil
}

func (s *Service) InvalidateCache() {
	s.cacheMu.Lock()
	s.cache = cachedSettings{}
	s.cacheMu.Unlock()
}

func (s *Service) EnsureTimezone(ctx context.Context, name string) (entity.Settings, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.EnsureTimezone")
	defer endSpan()

	settings, err := s.Load(ctx)
	if err != nil {
		return entity.Settings{}, err
	}

	stored := settings.Timezone

	if name == "" || name == stored {
		return settings, nil
	}

	return entity.Settings{}, fmt.Errorf("%w: stored %q, env %q",
		entity.ErrTimezoneSetOnce, stored, name)
}

func (s *Service) cachedLoad(ctx context.Context) (entity.Settings, bool, error) {
	now := s.clock.Now()

	s.cacheMu.RLock()
	cached, fresh := s.cache.value, now.Before(s.cache.expiresAt)
	s.cacheMu.RUnlock()

	if fresh {
		return cached, true, nil
	}

	settings, found, err := s.load(ctx)
	if err != nil || !found {
		return settings, found, err
	}

	s.cacheMu.Lock()
	s.cache = cachedSettings{value: settings, expiresAt: now.Add(settingsCacheTTL)}
	s.cacheMu.Unlock()

	return settings, true, nil
}

func (s *Service) load(ctx context.Context) (entity.Settings, bool, error) {
	raw, found, err := s.store.Setting(ctx, constant.SettingAppSettings)
	if err != nil {
		return entity.Settings{}, false, err
	}

	if !found {
		return entity.DefaultSettings(), false, nil
	}

	plain, err := s.sealer.Open(ctx, raw)
	if err != nil {
		return entity.Settings{}, false, fmt.Errorf("open settings: %w", err)
	}

	var settings entity.Settings
	if err := json.Unmarshal(plain, &settings); err != nil {
		return entity.Settings{}, false, fmt.Errorf("decode settings: %w", err)
	}

	return settings, true, nil
}

func (s *Service) create(ctx context.Context, settings entity.Settings) (bool, error) {
	sealed, err := s.encode(ctx, settings)
	if err != nil {
		return false, err
	}

	created, err := s.store.CreateSetting(ctx, constant.SettingAppSettings, sealed)
	if err != nil {
		return false, fmt.Errorf("store settings: %w", err)
	}

	if created {
		s.InvalidateCache()
	}

	return created, nil
}

func (s *Service) encode(ctx context.Context, settings entity.Settings) (string, error) {
	if err := settings.Validate(); err != nil {
		return "", err
	}

	encoded, err := json.Marshal(settings)
	if err != nil {
		return "", fmt.Errorf("encode settings: %w", err)
	}

	sealed, err := s.sealer.Seal(ctx, encoded)
	if err != nil {
		return "", fmt.Errorf("seal settings: %w", err)
	}

	return sealed, nil
}
