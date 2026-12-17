// Package notifications owns Web Push subscriptions, the dormant action
// preference registry, the outbox and the delivery pass. It speaks the push
// protocol through the repository/push adapter and never writes a ledger entry.
package notifications

import (
	"context"
	"errors"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/push"
)

const (
	TestRateLimit     = 30 * time.Second
	DefaultExpiry     = constant.NotificationDefaultExpiry
	DeliveryBatch     = 25
	MaxAttempts       = 5
	ClaimStale        = 10 * time.Minute
	RetryBase         = 30 * time.Second
	RetryMax          = time.Hour
	PruneRetention    = 7 * 24 * time.Hour
	NotificationEvery = 5 * time.Second
)

var (
	ErrUnknownAction       = errors.New("unknown notification action")
	ErrInvalidSubscription = push.ErrInvalidSubscription
	ErrRateLimited         = errors.New("notification rate limited")
	ErrNoSubscription      = errors.New("no push subscription for this session")
	ErrInvalidNotification = errors.New("invalid notification")
)

type Action struct {
	Kind    string
	Default bool
}

type ActionPreference struct {
	Kind    string
	Enabled bool
}

type State struct {
	PublicKey string
	Actions   []ActionPreference
}

type RegisterInput struct {
	SessionRef string
	Endpoint   string
	P256dh     string
	Auth       string
}

func DefaultActions() []Action {
	return []Action{
		{Kind: constant.NotificationKindCaptureReady, Default: false},
		{Kind: constant.NotificationKindEntryPosted, Default: false},
	}
}

type Contract interface {
	State(ctx context.Context) (State, error)
	SetPreference(ctx context.Context, kind string, enabled bool) (ActionPreference, error)
	RegisterSubscription(ctx context.Context, in RegisterInput) (entity.PushSubscription, bool, error)
	RevokeSubscription(ctx context.Context, ref string) (entity.PushSubscription, error)
	SendTest(ctx context.Context, sessionRef string) (int, error)
	Notify(ctx context.Context, kind, dedupeKey string, message entity.NotificationMessage) (int, error)
}

type DeliverySummary struct {
	Sent    int
	Retried int
	Failed  int
	Expired int
	Pruned  int
}

type TimeSource interface{ Now() time.Time }
