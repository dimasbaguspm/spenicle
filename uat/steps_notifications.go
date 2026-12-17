package uat

import (
	"context"
	"errors"
	"fmt"
)

func theNotificationOutboxHolds(ctx context.Context, want int, kind string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	if w.store == nil {
		return ctx, errors.New(`no running API: add the step "a running API" first`)
	}

	var got int
	if queryErr := w.store.DB().QueryRowContext(ctx,
		`SELECT COUNT(*) FROM notification_outbox WHERE kind = ?`, kind).Scan(&got); queryErr != nil {
		return ctx, fmt.Errorf("count notification outbox: %w", queryErr)
	}

	if got != want {
		return ctx, fmt.Errorf("notification outbox holds %d %q rows, want %d", got, kind, want)
	}

	return ctx, nil
}
