package settings

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository"
)

type Service struct {
	store  repository.System
	sealer seal.Sealer
	clock  TimeSource
}
type TimeSource interface{ Now() time.Time }

func New(store repository.System, sealer seal.Sealer, clock TimeSource) *Service {
	return &Service{store: store, sealer: sealer, clock: clock}
}

var _ Contract = (*Service)(nil)

// Initialize writes the settings row and setup marker for a new database that joins an instance
// whose owner already exists; the base currency and timezone are fixed from the moment it opens.
func (s *Service) Initialize(ctx context.Context, settings entity.Settings) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.Initialize")
	defer endSpan()

	if err := settings.Validate(); err != nil {
		return err
	}

	sealed, err := s.encode(ctx, settings)
	if err != nil {
		return err
	}

	created, err := s.store.CreateSetting(ctx, constant.SettingAppSettings, sealed)
	if err != nil {
		return fmt.Errorf("store settings: %w", err)
	}

	if !created {
		return nil
	}

	if err := s.store.SetSetting(ctx, constant.SettingSetupCompletedAt,
		s.clock.Now().UTC().Format(constant.TimestampLayout)); err != nil {
		return fmt.Errorf("store setup marker: %w", err)
	}

	return nil
}

func (s *Service) Load(ctx context.Context) (entity.Settings, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.Load")
	defer endSpan()

	settings, _, err := s.load(ctx)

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

	settings, exists, err := s.load(ctx)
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
		stored, _, loadErr := s.load(ctx)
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

	return settings, nil
}

func (s *Service) LoadExtraction(ctx context.Context) (entity.Extraction, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.LoadExtraction")
	defer endSpan()

	raw, found, err := s.store.Setting(ctx, constant.SettingExtraction)
	if err != nil {
		return entity.Extraction{}, err
	}

	if found {
		plain, openErr := s.sealer.Open(ctx, raw)
		if openErr != nil {
			return entity.Extraction{}, fmt.Errorf("open extraction settings: %w", openErr)
		}

		var config entity.Extraction
		if decodeErr := json.Unmarshal(plain, &config); decodeErr != nil {
			return entity.Extraction{}, fmt.Errorf("decode extraction settings: %w", decodeErr)
		}

		return config.Normalize(), nil
	}

	legacy, err := s.loadLegacySnapToJSON(ctx)
	if err != nil {
		return entity.Extraction{}, err
	}

	if strings.TrimSpace(legacy.APIKey) == "" {
		return entity.DefaultExtraction(), nil
	}

	return entity.Extraction{
		Active: entity.ExtractionProviderSnapToJSON,
		Providers: map[string]entity.ExtractionProvider{
			entity.ExtractionProviderSnapToJSON: {
				APIKey:   legacy.APIKey,
				SchemaID: legacy.SchemaID,
			},
		},
	}.Normalize(), nil
}

func (s *Service) SaveExtraction(
	ctx context.Context,
	config entity.Extraction,
) (entity.Extraction, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.SaveExtraction")
	defer endSpan()

	normalized := config.Normalize()
	if err := normalized.Validate(); err != nil {
		return entity.Extraction{}, err
	}

	return s.storeExtraction(ctx, normalized)
}

func (s *Service) ClearExtractionProvider(
	ctx context.Context,
	provider string,
) (entity.Extraction, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.ClearExtractionProvider")
	defer endSpan()

	current, err := s.LoadExtraction(ctx)
	if err != nil {
		return entity.Extraction{}, err
	}

	trimmed := strings.TrimSpace(provider)
	if trimmed == "" {
		saved, clearErr := s.storeExtraction(ctx, entity.DefaultExtraction())
		if clearErr != nil {
			return entity.Extraction{}, clearErr
		}

		_, _ = s.SaveAssistant(ctx, "")

		return saved, nil
	}

	if _, ok := entity.ExtractionProviderByID(trimmed); !ok {
		return entity.Extraction{}, entity.ErrExtractionProviderUnknown
	}

	delete(current.Providers, trimmed)

	if current.Active == trimmed {
		current.Active = ""
	}

	assistant, assistantErr := s.LoadAssistant(ctx)
	if assistantErr == nil && assistant.Provider == trimmed {
		_, _ = s.SaveAssistant(ctx, "")
	}

	return s.storeExtraction(ctx, current.Normalize())
}

func (s *Service) LoadAssistant(ctx context.Context) (entity.AssistantSettings, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.LoadAssistant")
	defer endSpan()

	raw, found, err := s.store.Setting(ctx, constant.SettingAssistant)
	if err != nil {
		return entity.AssistantSettings{}, err
	}

	if !found {
		return entity.AssistantSettings{}, nil
	}

	plain, err := s.sealer.Open(ctx, raw)
	if err != nil {
		return entity.AssistantSettings{}, fmt.Errorf("open assistant settings: %w", err)
	}

	var config entity.AssistantSettings
	if decodeErr := json.Unmarshal(plain, &config); decodeErr != nil {
		return entity.AssistantSettings{}, fmt.Errorf("decode assistant settings: %w", decodeErr)
	}

	return config.Normalize(), nil
}

func (s *Service) SaveAssistant(
	ctx context.Context,
	provider string,
) (entity.AssistantSettings, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.SaveAssistant")
	defer endSpan()

	config := entity.AssistantSettings{Provider: strings.TrimSpace(provider)}

	if config.Provider != "" {
		spec, ok := entity.ExtractionProviderByID(config.Provider)
		if !ok || spec.Kind != entity.ExtractionKindOpenAICompatible {
			return entity.AssistantSettings{}, entity.ErrAssistantProvider
		}

		extraction, err := s.LoadExtraction(ctx)
		if err != nil {
			return entity.AssistantSettings{}, err
		}

		saved, found := extraction.Provider(config.Provider)
		if !found || saved.APIKey == "" || saved.Model == "" {
			return entity.AssistantSettings{}, entity.ErrAssistantProvider
		}
	}

	encoded, err := json.Marshal(config)
	if err != nil {
		return entity.AssistantSettings{}, fmt.Errorf("encode assistant settings: %w", err)
	}

	sealed, err := s.sealer.Seal(ctx, encoded)
	if err != nil {
		return entity.AssistantSettings{}, fmt.Errorf("seal assistant settings: %w", err)
	}

	if err := s.store.SetSetting(ctx, constant.SettingAssistant, sealed); err != nil {
		return entity.AssistantSettings{}, fmt.Errorf("store assistant settings: %w", err)
	}

	return config, nil
}

// LoadSnapToJSON answers the legacy SnapToJSON view over the provider map, so the old
// setting routes and the single-provider UI keep their shape without a second store.
func (s *Service) LoadSnapToJSON(ctx context.Context) (entity.SnapToJSON, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.LoadSnapToJSON")
	defer endSpan()

	extraction, err := s.LoadExtraction(ctx)
	if err != nil {
		return entity.SnapToJSON{}, err
	}

	provider, _ := extraction.Provider(entity.ExtractionProviderSnapToJSON)

	return entity.SnapToJSON{APIKey: provider.APIKey, SchemaID: provider.SchemaID}, nil
}

func (s *Service) SaveSnapToJSON(
	ctx context.Context,
	config entity.SnapToJSON,
) (entity.SnapToJSON, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.SaveSnapToJSON")
	defer endSpan()

	normalized := config.Normalize()

	if normalized.APIKey == "" || len(normalized.APIKey) > 1024 {
		return entity.SnapToJSON{}, entity.ErrSnapToJSONKey
	}

	if normalized.SchemaID == "" {
		return entity.SnapToJSON{}, entity.ErrSnapToJSONSchema
	}

	if err := normalized.Validate(); err != nil {
		return entity.SnapToJSON{}, err
	}

	current, err := s.LoadExtraction(ctx)
	if err != nil {
		return entity.SnapToJSON{}, err
	}

	if current.Providers == nil {
		current.Providers = map[string]entity.ExtractionProvider{}
	}

	current.Providers[entity.ExtractionProviderSnapToJSON] = entity.ExtractionProvider{
		APIKey:   normalized.APIKey,
		SchemaID: normalized.SchemaID,
	}
	current.Active = entity.ExtractionProviderSnapToJSON

	saved, err := s.storeExtraction(ctx, current.Normalize())
	if err != nil {
		return entity.SnapToJSON{}, err
	}

	provider := saved.Providers[entity.ExtractionProviderSnapToJSON]

	return entity.SnapToJSON{APIKey: provider.APIKey, SchemaID: provider.SchemaID}, nil
}

func (s *Service) ClearSnapToJSON(ctx context.Context) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Settings.ClearSnapToJSON")
	defer endSpan()

	_, err := s.ClearExtractionProvider(ctx, entity.ExtractionProviderSnapToJSON)

	return err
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

func (s *Service) storeExtraction(
	ctx context.Context,
	config entity.Extraction,
) (entity.Extraction, error) {
	//nolint:gosec // G117: the envelope is sealed before it is stored and never logged
	encoded, err := json.Marshal(config)
	if err != nil {
		return entity.Extraction{}, fmt.Errorf("encode extraction settings: %w", err)
	}

	sealed, err := s.sealer.Seal(ctx, encoded)
	if err != nil {
		return entity.Extraction{}, fmt.Errorf("seal extraction settings: %w", err)
	}

	if err := s.store.SetSetting(ctx, constant.SettingExtraction, sealed); err != nil {
		return entity.Extraction{}, fmt.Errorf("store extraction settings: %w", err)
	}

	return config, nil
}

func (s *Service) loadLegacySnapToJSON(ctx context.Context) (entity.SnapToJSON, error) {
	raw, found, err := s.store.Setting(ctx, constant.SettingSnapToJSON)
	if err != nil {
		return entity.SnapToJSON{}, err
	}

	if !found {
		return entity.DefaultSnapToJSON(), nil
	}

	plain, err := s.sealer.Open(ctx, raw)
	if err != nil {
		return entity.SnapToJSON{}, fmt.Errorf("open snaptojson settings: %w", err)
	}

	var config entity.SnapToJSON
	if err := json.Unmarshal(plain, &config); err != nil {
		return entity.SnapToJSON{}, fmt.Errorf("decode snaptojson settings: %w", err)
	}

	return config.Normalize(), nil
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
