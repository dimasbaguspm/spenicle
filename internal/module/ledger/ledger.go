// Package ledger is the posting module: it validates an intent and writes one
// balanced entry. This file is the package's contract; service.go implements it.
package ledger

import (
	"context"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/notify"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository"
)

//nolint:interfacebloat // one narrow ledger surface the handlers and sibling modules consume
type Contract interface {
	Post(ctx context.Context, in PostInput) (entity.Entry, bool, error)
	List(ctx context.Context, filter entity.EntryFilter) ([]entity.Entry, error)
	SuggestNotes(ctx context.Context, query string, limit int) ([]entity.NoteSuggestion, error)
	Get(ctx context.Context, ref string) (entity.Entry, error)
	EntrySummary(ctx context.Context, entry entity.Entry) string
	Reverse(ctx context.Context, ref, reason string) (entity.Entry, error)
	Correct(ctx context.Context, ref string, in CorrectInput) (entity.Entry, error)
	Amend(ctx context.Context, ref string, in AmendInput) (entity.Entry, error)
	Reconcile(ctx context.Context, ref string, reconciled bool) (entity.Entry, error)
	ReconcileMany(ctx context.Context, refs []string, reconciled bool) (int, error)
	Reclassify(ctx context.Context, refs []string, categoryRef string) (int, error)
	Build(ctx context.Context, in PostInput) (entity.Entry, bool, error)
}

type Service struct {
	entries  repository.Ledger
	accounts AccountSource
	payees   PayeeSource
	base     BaseCurrencySource
	rates    RateSource
	clock    TimeSource
	notifier notify.Notifier
}

type BaseCurrencySource interface {
	BaseCurrency(ctx context.Context) (string, error)
}

type RateSource interface {
	Rate(ctx context.Context, base, quote string, on time.Time) (entity.Rate, bool, error)
}

type PayeeSource interface {
	PayeeByRef(ctx context.Context, ref string) (entity.Payee, bool, error)
}

type AccountSource interface {
	AccountByRef(ctx context.Context, ref string) (entity.Account, bool, error)
}

type TimeSource interface{ Now() time.Time }

func New(
	entries repository.Ledger,
	accounts AccountSource,
	payees PayeeSource,
	base BaseCurrencySource,
	rates RateSource,
	clock TimeSource,
	notifier notify.Notifier,
) *Service {
	return &Service{
		entries:  entries,
		accounts: accounts,
		payees:   payees,
		base:     base,
		rates:    rates,
		clock:    clock,
		notifier: notifier,
	}
}

var _ Contract = (*Service)(nil)

type CorrectInput struct {
	OccurredOn *time.Time
	Note       *string
	PayeeRef   *string
	Postings   []PostingInput
	Reason     string
}

type PostInput = entity.PostInput

type PostingInput = entity.PostingInput
