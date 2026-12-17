package handlers

import (
	"context"
	"log/slog"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
)

const NotificationEvery = notifications.NotificationEvery

func (r *Runner) notificationTick(ctx context.Context) {
	if r.Notifier == nil {
		return
	}

	ctx = actor.With(ctx, actor.From{Kind: constant.AuditActorWorker})

	start := time.Now()

	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Notifications.Deliver")
	defer endSpan()

	summary, err := r.Notifier.Run(ctx, r.clock.Now(), notifications.DeliveryBatch)

	outcome := telemetry.OutcomeOK
	if err != nil {
		outcome = telemetry.OutcomeFailed
	}

	telemetry.RecordWorkerRun(ctx, telemetry.JobNotifications, outcome,
		int64(summary.Sent+summary.Retried+summary.Failed+summary.Expired), time.Since(start))
	telemetry.RecordNotificationDelivery(ctx, telemetry.OutcomeSent, int64(summary.Sent))
	telemetry.RecordNotificationDelivery(ctx, telemetry.OutcomeRetried, int64(summary.Retried))
	telemetry.RecordNotificationDelivery(ctx, telemetry.OutcomeFailed, int64(summary.Failed))
	telemetry.RecordNotificationDelivery(ctx, telemetry.OutcomeExpired, int64(summary.Expired))

	if err != nil {
		r.logger.Warn(ctx, "notification delivery pass failed", slog.Any("error", err))

		return
	}

	if summary.Sent+summary.Retried+summary.Failed+summary.Expired == 0 {
		return
	}

	r.logger.Info(ctx, "notification delivery finished",
		slog.Int("sent", summary.Sent),
		slog.Int("retried", summary.Retried),
		slog.Int("failed", summary.Failed),
		slog.Int("expired", summary.Expired))
}

func (r *Runner) pruneNotifications(ctx context.Context, now time.Time) {
	if r.Notifier == nil {
		return
	}

	ctx = actor.With(ctx, actor.From{Kind: constant.AuditActorWorker})

	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Notifications.Prune")
	defer endSpan()

	pruned, err := r.Notifier.Prune(ctx, now)
	if err != nil {
		r.logger.Warn(ctx, "notification prune failed", slog.Any("error", err))

		return
	}

	if pruned > 0 {
		r.logger.Info(ctx, "notifications pruned", slog.Int("pruned", pruned))
	}
}
