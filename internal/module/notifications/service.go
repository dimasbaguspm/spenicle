package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository"
	"github.com/dimasbaguspm/spenicle/internal/repository/push"
)

type SettingStore interface {
	Setting(ctx context.Context, key string) (string, bool, error)
	CreateSetting(ctx context.Context, key, value string) (bool, error)
}

type Service struct {
	store   repository.Notifications
	sealer  seal.Sealer
	key     *push.KeyPair
	actions []Action
	clock   TimeSource
}

func New(
	store repository.Notifications,
	sealer seal.Sealer,
	key *push.KeyPair,
	actions []Action,
	clock TimeSource,
) *Service {
	registry := make([]Action, len(actions))
	copy(registry, actions)

	return &Service{store: store, sealer: sealer, key: key, actions: registry, clock: clock}
}

var _ Contract = (*Service)(nil)

func EnsureVAPID(
	ctx context.Context,
	store SettingStore,
	sealer seal.Sealer,
) (*push.KeyPair, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.EnsureVAPID")
	defer endSpan()

	existing, found, err := store.Setting(ctx, constant.SettingVAPIDPrivateKey)
	if err != nil {
		return nil, err
	}

	if found {
		plain, openErr := sealer.Open(ctx, existing)
		if openErr != nil {
			return nil, fmt.Errorf("open vapid key: %w", openErr)
		}

		return push.KeyPairFromPrivate(string(plain))
	}

	candidate, err := push.NewKeyPair()
	if err != nil {
		return nil, err
	}

	sealed, err := sealer.Seal(ctx, []byte(candidate.Private()))
	if err != nil {
		return nil, fmt.Errorf("seal vapid key: %w", err)
	}

	created, err := store.CreateSetting(ctx, constant.SettingVAPIDPrivateKey, sealed)
	if err != nil {
		return nil, err
	}

	if created {
		return candidate, nil
	}

	stored, found, err := store.Setting(ctx, constant.SettingVAPIDPrivateKey)
	if err != nil {
		return nil, err
	}

	if !found {
		return nil, errors.New("vapid key disappeared during boot")
	}

	plain, err := sealer.Open(ctx, stored)
	if err != nil {
		return nil, fmt.Errorf("open vapid key: %w", err)
	}

	return push.KeyPairFromPrivate(string(plain))
}

func (s *Service) State(ctx context.Context) (State, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.State")
	defer endSpan()

	stored, err := s.store.ListNotificationPreferences(ctx)
	if err != nil {
		return State{}, err
	}

	byKind := make(map[string]bool, len(stored))
	for _, preference := range stored {
		byKind[preference.Kind] = preference.Enabled
	}

	actions := make([]ActionPreference, 0, len(s.actions))
	for _, action := range s.actions {
		enabled := action.Default
		if storedEnabled, ok := byKind[action.Kind]; ok {
			enabled = storedEnabled
		}

		actions = append(actions, ActionPreference{Kind: action.Kind, Enabled: enabled})
	}

	return State{
		PublicKey: s.key.Public(),
		Actions:   actions,
	}, nil
}

func (s *Service) SetPreference(
	ctx context.Context,
	kind string,
	enabled bool,
) (ActionPreference, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.SetPreference")
	defer endSpan()

	action, ok := s.action(strings.TrimSpace(kind))
	if !ok {
		return ActionPreference{}, fmt.Errorf("%w: %s", ErrUnknownAction, kind)
	}

	saved, err := s.store.SaveNotificationPreference(ctx, entity.NotificationPreference{
		Kind:      action.Kind,
		Enabled:   enabled,
		UpdatedAt: s.clock.Now(),
	})
	if err != nil {
		return ActionPreference{}, err
	}

	return ActionPreference{Kind: saved.Kind, Enabled: saved.Enabled}, nil
}

func (s *Service) RegisterSubscription(
	ctx context.Context,
	in RegisterInput,
) (entity.PushSubscription, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.RegisterSubscription")
	defer endSpan()

	sessionRef := strings.TrimSpace(in.SessionRef)
	if sessionRef == "" {
		return entity.PushSubscription{}, false, fmt.Errorf("%w: missing session", ErrInvalidSubscription)
	}

	endpoint := strings.TrimSpace(in.Endpoint)
	p256dh := strings.TrimSpace(in.P256dh)
	auth := strings.TrimSpace(in.Auth)

	if err := push.ValidateSubscription(endpoint, p256dh, auth); err != nil {
		return entity.PushSubscription{}, false, err
	}

	bundle, err := json.Marshal(subscriptionSecrets{
		Endpoint: endpoint,
		P256dh:   p256dh,
		Auth:     auth,
	})
	if err != nil {
		return entity.PushSubscription{}, false, fmt.Errorf("encode subscription: %w", err)
	}

	sealed, err := s.sealer.Seal(ctx, bundle)
	if err != nil {
		return entity.PushSubscription{}, false, fmt.Errorf("seal subscription: %w", err)
	}

	now := s.clock.Now()

	saved, created, err := s.store.UpsertPushSubscription(ctx, entity.PushSubscription{
		SessionRef:   sessionRef,
		EndpointHash: s.sealer.Digest("push-subscription:" + endpoint),
		Secrets:      sealed,
		CreatedAt:    now,
	}, now)
	if err != nil {
		return entity.PushSubscription{}, false, err
	}

	return saved, created, nil
}

func (s *Service) RevokeSubscription(
	ctx context.Context,
	ref string,
) (entity.PushSubscription, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.RevokeSubscription")
	defer endSpan()

	revoked, found, err := s.store.RevokePushSubscription(ctx, ref, s.clock.Now())
	if err != nil {
		return entity.PushSubscription{}, err
	}

	if !found {
		return entity.PushSubscription{}, fmt.Errorf("%w: push subscription %s", entity.ErrNotFound, ref)
	}

	return revoked, nil
}

func (s *Service) SendTest(ctx context.Context, sessionRef string) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.SendTest")
	defer endSpan()

	now := s.clock.Now()

	latest, found, err := s.store.LatestTestCreatedAt(ctx, sessionRef)
	if err != nil {
		return 0, err
	}

	if found && now.Sub(latest) < TestRateLimit && now.Sub(latest) >= 0 {
		return 0, ErrRateLimited
	}

	subscriptions, err := s.store.ListActivePushSubscriptions(ctx, sessionRef)
	if err != nil {
		return 0, err
	}

	if len(subscriptions) == 0 {
		return 0, ErrNoSubscription
	}

	message := entity.NotificationMessage{
		Kind:  constant.NotificationKindTest,
		Title: "Spenicle",
		Body:  "Notifications are working on this device.",
		URL:   "/settings/notifications",
		Tag:   "spenicle-test",
	}

	if validationErr := validating.Struct(message); validationErr != nil {
		return 0, validationErr
	}

	payload, err := json.Marshal(message)
	if err != nil {
		return 0, fmt.Errorf("encode notification payload: %w", err)
	}

	dedupeKey := "test:" + uuid.New()
	deliveries := make([]entity.NotificationDelivery, 0, len(subscriptions))

	for _, subscription := range subscriptions {
		deliveries = append(deliveries, entity.NotificationDelivery{
			SubscriptionRef: subscription.Ref,
			Kind:            constant.NotificationKindTest,
			DedupeKey:       dedupeKey,
			Payload:         string(payload),
			AvailableAt:     now,
			ExpiresAt:       now.Add(DefaultExpiry),
			CreatedAt:       now,
		})
	}

	return s.store.EnqueueNotificationDeliveries(ctx, deliveries)
}

func (s *Service) Notify(
	ctx context.Context,
	kind, dedupeKey string,
	message entity.NotificationMessage,
) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.Notify")
	defer endSpan()

	action, ok := s.action(strings.TrimSpace(kind))
	if !ok {
		return 0, fmt.Errorf("%w: %s", ErrUnknownAction, kind)
	}

	key := strings.TrimSpace(dedupeKey)
	if key == "" {
		return 0, fmt.Errorf("%w: dedupe key is required", ErrInvalidNotification)
	}

	if validationErr := validating.Struct(message); validationErr != nil {
		return 0, validationErr
	}

	enabled, err := s.enabled(ctx, action)
	if err != nil || !enabled {
		return 0, err
	}

	subscriptions, err := s.store.ListActivePushSubscriptions(ctx, "")
	if err != nil || len(subscriptions) == 0 {
		return 0, err
	}

	payload, err := json.Marshal(message)
	if err != nil {
		return 0, fmt.Errorf("encode notification payload: %w", err)
	}

	now := s.clock.Now()

	deliveries := make([]entity.NotificationDelivery, 0, len(subscriptions))
	for _, subscription := range subscriptions {
		deliveries = append(deliveries, entity.NotificationDelivery{
			SubscriptionRef: subscription.Ref,
			Kind:            action.Kind,
			DedupeKey:       key,
			Payload:         string(payload),
			AvailableAt:     now,
			ExpiresAt:       now.Add(DefaultExpiry),
			CreatedAt:       now,
		})
	}

	return s.store.EnqueueNotificationDeliveries(ctx, deliveries)
}

func (s *Service) enabled(ctx context.Context, action Action) (bool, error) {
	stored, err := s.store.ListNotificationPreferences(ctx)
	if err != nil {
		return false, err
	}

	for _, preference := range stored {
		if preference.Kind == action.Kind {
			return preference.Enabled, nil
		}
	}

	return action.Default, nil
}

func (s *Service) action(kind string) (Action, bool) {
	for _, candidate := range s.actions {
		if candidate.Kind == kind {
			return candidate, true
		}
	}

	return Action{}, false
}

type subscriptionSecrets struct {
	Endpoint string `json:"endpoint"`
	P256dh   string `json:"p256dh"`
	Auth     string `json:"auth"`
}
