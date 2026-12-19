// Package intake turns a mail into a capture. It never posts the ledger: a poll produces
// a captures row, and only an approval does. The mailbox is a driven adapter, so a new
// provider is one implementation plus one line in the composition root.
package intake

import (
	"context"
	"errors"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
)

var (
	ErrNotConfigured    = errors.New("intake is not configured")
	ErrNoWatchlist      = errors.New("intake has no watchlist")
	ErrNothingToCapture = errors.New("the mail has no words to capture")
	ErrGone             = errors.New("the provider no longer has that message")
)

// Watch is one thing the mailbox is searched for: a sender or a subject phrase. It shapes
// the provider's own query, so a mail nothing watches is never read, let alone stored.
type Watch struct {
	Kind    string `json:"kind"    validate:"oneof=sender subject"`
	Pattern string `json:"pattern" validate:"required,max=200"`
	// Enabled is a pointer so a watch stored before this field existed reads as on.
	Enabled *bool `json:"enabled,omitempty"`
}

func (w Watch) Active() bool { return w.Enabled == nil || *w.Enabled }

// Mail is one message as any provider presents it: an opaque handle to fetch it again,
// the headers a human recognises, and the raw MIME bytes for the one shared parser.
type Mail struct {
	Ref        string
	ThreadRef  string
	MessageID  string
	From       string
	Subject    string
	Revision   string
	ReceivedAt time.Time
	Raw        []byte
}

type Mailbox interface {
	Source() string
	List(ctx context.Context, since time.Time, limit int, watches []Watch) ([]string, error)
	Fetch(ctx context.Context, messageRef string) (Mail, error)
}

type Contract interface {
	Poll(ctx context.Context, now time.Time) (Result, error)
	Refresh(ctx context.Context, ref string, now time.Time) (entity.MailMessage, error)
	Capture(ctx context.Context, ref string, now time.Time) (entity.MailMessage, error)
	MessageByRef(ctx context.Context, ref string) (entity.MailMessage, bool, error)
	Messages(ctx context.Context, filter entity.MailMessageFilter) ([]entity.MailMessage, error)
	Sweep(ctx context.Context, now time.Time) (int, error)
	Configure(ctx context.Context, in Config) (Config, error)
	Config(ctx context.Context) (Config, error)
}

type Result struct {
	Indexed   int
	Captured  int
	Skipped   int
	Failed    int
	Unchanged int
}

type Config struct {
	Enabled   bool    `json:"enabled"`
	Watchlist []Watch `json:"watchlist"`
}

type Store interface {
	InsertMailMessage(ctx context.Context, message entity.MailMessage) (entity.MailMessage, error)
	MailMessageByRef(ctx context.Context, ref string) (entity.MailMessage, bool, error)
	MailMessageBySource(
		ctx context.Context,
		source, messageRef string,
	) (entity.MailMessage, bool, error)
	UpdateMailMessage(ctx context.Context, message entity.MailMessage) (entity.MailMessage, error)
	ListMailMessages(
		ctx context.Context,
		filter entity.MailMessageFilter,
	) ([]entity.MailMessage, error)
	KnownMailRefs(ctx context.Context, source string, refs []string) (map[string]bool, error)
	ExpiredMailBodies(
		ctx context.Context,
		before time.Time,
		limit int,
	) ([]entity.MailMessage, error)
	PurgeMailBody(ctx context.Context, ref string, at time.Time) (bool, error)
}

type Captures interface {
	Create(ctx context.Context, in CaptureInput) (entity.Capture, bool, error)
}

type CaptureInput struct {
	IdempotencyKey string
	Kind           string
	RawText        string
	ArtifactHash   string
	GroupLabel     string
	ReceivedAt     time.Time
	Artifact       *extraction.Artifact
}
