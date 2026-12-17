package notifications

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository"
	"github.com/dimasbaguspm/spenicle/internal/repository/push"
)

const (
	outcomeSent    = "sent"
	outcomeRetried = "retried"
	outcomeFailed  = "failed"
	outcomeExpired = "expired"
	maxErrorLength = 500
)

type Deliverer struct {
	store  repository.Notifications
	sealer seal.Sealer
	sender push.Sender
}

func NewDeliverer(
	store repository.Notifications,
	sealer seal.Sealer,
	sender push.Sender,
) *Deliverer {
	return &Deliverer{store: store, sealer: sealer, sender: sender}
}

func (d *Deliverer) Run(ctx context.Context, now time.Time, limit int) (DeliverySummary, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.DeliverDue")
	defer endSpan()

	if limit <= 0 {
		limit = DeliveryBatch
	}

	due, err := d.store.ClaimDueNotifications(ctx, now, now.Add(-ClaimStale), limit)
	if err != nil {
		return DeliverySummary{}, err
	}

	var summary DeliverySummary

	for _, delivery := range due {
		outcome, deliverErr := d.deliverOne(ctx, delivery, now)
		if deliverErr != nil {
			return summary, deliverErr
		}

		switch outcome {
		case outcomeSent:
			summary.Sent++
		case outcomeRetried:
			summary.Retried++
		case outcomeFailed:
			summary.Failed++
		case outcomeExpired:
			summary.Expired++
		}
	}

	return summary, nil
}

func (d *Deliverer) Prune(ctx context.Context, now time.Time) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Notifications.Prune")
	defer endSpan()

	return d.store.PruneNotifications(ctx, now.Add(-PruneRetention))
}

func (d *Deliverer) deliverOne(
	ctx context.Context,
	delivery entity.NotificationDelivery,
	now time.Time,
) (string, error) {
	if !delivery.ExpiresAt.After(now) {
		if err := d.store.MarkNotificationExpired(ctx, delivery.Ref, now); err != nil {
			return "", err
		}

		return outcomeExpired, nil
	}

	subscription, found, err := d.store.PushSubscriptionByRef(ctx, delivery.SubscriptionRef)
	if err != nil {
		return "", err
	}

	if !found || subscription.RevokedAt != nil {
		return d.markFailed(ctx, delivery.Ref, "subscription revoked", now)
	}

	target, err := d.openSubscription(ctx, subscription.Secrets)
	if err != nil {
		return d.markFailed(ctx, delivery.Ref, "subscription unreadable", now)
	}

	result, sendErr := d.sender.Send(ctx, target, []byte(delivery.Payload))
	if sendErr != nil {
		return d.retryOrFail(ctx, delivery, now, sendErr.Error(), 0)
	}

	if result.Success() {
		return d.markSent(ctx, delivery.Ref, subscription.Ref, now)
	}

	if result.Gone() {
		return d.markGone(ctx, delivery.Ref, subscription.Ref, result.Status, now)
	}

	if result.Retryable() {
		message := fmt.Sprintf("push service answered %d", result.Status)

		return d.retryOrFail(ctx, delivery, now, message, result.RetryAfter)
	}

	message := fmt.Sprintf("push service refused %d", result.Status)

	return d.markFailed(ctx, delivery.Ref, message, now)
}

func (d *Deliverer) markSent(
	ctx context.Context,
	deliveryRef, subscriptionRef string,
	now time.Time,
) (string, error) {
	if err := d.store.MarkNotificationSent(ctx, deliveryRef, now); err != nil {
		return "", err
	}

	if err := d.store.TouchPushSubscription(ctx, subscriptionRef, now); err != nil {
		return "", err
	}

	return outcomeSent, nil
}

func (d *Deliverer) markGone(
	ctx context.Context,
	deliveryRef, subscriptionRef string,
	status int,
	now time.Time,
) (string, error) {
	if _, _, err := d.store.RevokePushSubscription(ctx, subscriptionRef, now); err != nil {
		return "", err
	}

	message := fmt.Sprintf("subscription gone: %d", status)

	return d.markFailed(ctx, deliveryRef, message, now)
}

func (d *Deliverer) markFailed(
	ctx context.Context,
	ref, message string,
	now time.Time,
) (string, error) {
	if err := d.store.MarkNotificationFailed(ctx, ref, clip(message), now); err != nil {
		return "", err
	}

	return outcomeFailed, nil
}

func (d *Deliverer) retryOrFail(
	ctx context.Context,
	delivery entity.NotificationDelivery,
	now time.Time,
	message string,
	hint time.Duration,
) (string, error) {
	text := clip(message)

	if delivery.Attempts >= MaxAttempts {
		if err := d.store.MarkNotificationFailed(ctx, delivery.Ref, text, now); err != nil {
			return "", err
		}

		return outcomeFailed, nil
	}

	next := now.Add(retryDelay(delivery.Attempts, hint))
	if err := d.store.MarkNotificationRetry(ctx, delivery.Ref, next, text); err != nil {
		return "", err
	}

	return outcomeRetried, nil
}

func (d *Deliverer) openSubscription(ctx context.Context, sealed string) (push.Subscription, error) {
	plain, err := d.sealer.Open(ctx, sealed)
	if err != nil {
		return push.Subscription{}, fmt.Errorf("open subscription: %w", err)
	}

	var bundle subscriptionSecrets
	if err := json.Unmarshal(plain, &bundle); err != nil {
		return push.Subscription{}, fmt.Errorf("decode subscription: %w", err)
	}

	if err := push.ValidateSubscription(bundle.Endpoint, bundle.P256dh, bundle.Auth); err != nil {
		return push.Subscription{}, err
	}

	return push.Subscription{Endpoint: bundle.Endpoint, P256dh: bundle.P256dh, Auth: bundle.Auth}, nil
}

func retryDelay(attempts int, hint time.Duration) time.Duration {
	if hint > 0 {
		if hint > RetryMax {
			return RetryMax
		}

		return hint
	}

	if attempts < 1 {
		attempts = 1
	}

	delay := RetryBase
	for range attempts - 1 {
		delay *= 2
		if delay >= RetryMax {
			return RetryMax
		}
	}

	return delay
}

func clip(message string) string {
	if len(message) > maxErrorLength {
		return message[:maxErrorLength]
	}

	return message
}
