package ledger

import (
	"context"
	"errors"
	"fmt"
	"math/big"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/notify"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Service) Post(ctx context.Context, in PostInput) (entity.Entry, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.Post")
	defer endSpan()

	entry, created, err := s.Build(ctx, in)
	if err != nil || !created {
		return entry, created, err
	}

	saved, err := s.entries.InsertEntry(ctx, entry)
	if err != nil {
		if !errors.Is(err, entity.ErrDuplicate) || in.IdempotencyKey == "" {
			return entity.Entry{}, false, err
		}

		existing, found, readErr := s.entries.EntryByIdempotencyKey(ctx, in.IdempotencyKey)
		if readErr != nil {
			return entity.Entry{}, false, readErr
		}

		if found {
			return existing, false, nil
		}

		return entity.Entry{}, false, err
	}

	telemetry.RecordLedgerPost(ctx, saved.Source, int64(len(saved.Postings)))

	if saved.Source != constant.EntrySourceStatement {
		notify.Publish(ctx, s.notifier,
			notify.EntryPosted(saved.Ref, s.EntrySummary(ctx, saved)))
	}

	return saved, true, nil
}

func (s *Service) Build(ctx context.Context, in PostInput) (entity.Entry, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.Build")
	defer endSpan()

	if in.IdempotencyKey != "" {
		existing, found, err := s.entries.EntryByIdempotencyKey(ctx, in.IdempotencyKey)
		if err != nil {
			return entity.Entry{}, false, err
		}

		if found {
			return existing, false, nil
		}
	}

	if in.PayeeRef != "" {
		if err := s.requirePayee(ctx, in.PayeeRef); err != nil {
			return entity.Entry{}, false, err
		}
	}

	baseCode, err := s.base.BaseCurrency(ctx)
	if err != nil {
		return entity.Entry{}, false, fmt.Errorf("base currency: %w", err)
	}

	nativeCurrency, err := entity.CurrencyByCode(in.Currency)
	if err != nil {
		return entity.Entry{}, false, err
	}

	baseCurrency, err := entity.CurrencyByCode(baseCode)
	if err != nil {
		return entity.Entry{}, false, err
	}

	postings, err := s.buildPostings(ctx, in, nativeCurrency, baseCurrency)
	if err != nil {
		return entity.Entry{}, false, err
	}

	entry, err := entity.NewEntry(entity.Entry{
		IdempotencyKey:   in.IdempotencyKey,
		OccurredOn:       in.OccurredOn,
		PayeeRef:         in.PayeeRef,
		Note:             in.Note,
		Currency:         nativeCurrency.Code,
		Source:           in.Source,
		Postings:         postings,
		RecurringRuleRef: in.RecurringRuleRef,
		CreatedAt:        s.clock.Now(),
	})
	if err != nil {
		return entity.Entry{}, false, err
	}

	return entry, true, nil
}

func (s *Service) buildPostings(
	ctx context.Context,
	in PostInput,
	nativeCurrency, baseCurrency entity.Currency,
) ([]entity.Posting, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.BuildPostings")
	defer endSpan()

	postings := make([]entity.Posting, 0, len(in.Postings))
	known := make(map[string]entity.Account, len(in.Postings)+len(in.KnownAccounts))
	missing := make(map[string]bool, len(in.Postings))

	for ref, account := range in.KnownAccounts {
		known[ref] = account
	}

	for index, input := range in.Postings {
		account, found := known[input.AccountRef]
		if !found && !missing[input.AccountRef] {
			loaded, loadedFound, err := s.accountFor(ctx, input.AccountRef)
			if err != nil {
				return nil, err
			}

			found = loadedFound
			if found {
				known[input.AccountRef] = loaded
				account = loaded
			} else {
				missing[input.AccountRef] = true
			}
		}

		if !found {
			return nil, fmt.Errorf("posting %d: %w: account %s",
				index, entity.ErrInvalidPostings, input.AccountRef)
		}

		// an archived account is closed to new money; the entries it already holds stay readable
		if account.ArchivedAt != nil && !systemFallbackAccount(account) {
			return nil, fmt.Errorf("%w: posting %d names account %s", entity.ErrArchived, index, account.Ref)
		}

		posting := entity.Posting{
			AccountRef:  account.Ref,
			AmountMinor: input.AmountMinor,
			FXRateDate:  input.FXRateDate,
		}

		if err := s.applyRate(ctx, &posting, input, in.OccurredOn, nativeCurrency, baseCurrency); err != nil {
			return nil, fmt.Errorf("posting %d: %w", index, err)
		}

		postings = append(postings, posting)
	}

	return balanceBase(postings, nativeCurrency, baseCurrency)
}

func (s *Service) applyRate(
	ctx context.Context,
	posting *entity.Posting,
	input PostingInput,
	on time.Time,
	native, base entity.Currency,
) error {
	switch {
	case native.Code == base.Code:
		posting.BaseAmountMinor = input.AmountMinor
		posting.FXRate = "1"
		posting.FXSource = constant.FXSourceIdentity

		return nil
	case input.FXRate != "":
		return convertWith(posting, input, input.FXRate, constant.FXSourceManual, "", native, base)
	default:
		resolved, err := s.resolveRate(ctx, on, native.Code, base.Code)
		if err != nil {
			return err
		}

		return convertWith(posting, input, resolved.Rate, resolved.Source,
			resolved.OnDate.Format(constant.DateLayout), native, base)
	}
}

func systemFallbackAccount(account entity.Account) bool {
	return account.Name == constant.SeedExpenseAccount &&
		account.Kind == constant.AccountKindExpense
}

func (s *Service) resolveRate(
	ctx context.Context,
	on time.Time,
	native, base string,
) (entity.Rate, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.ResolveRate")
	defer endSpan()

	if s.rates == nil {
		return entity.Rate{}, noRate(native, base, on)
	}

	rate, found, err := s.rates.Rate(ctx, native, base, on)
	if err != nil {
		return entity.Rate{}, fmt.Errorf("rate: %w", err)
	}

	if found {
		if !sameDay(rate.OnDate, on) {
			rate.Source = constant.FXSourceCached
		}

		return rate, nil
	}

	crossed, crossedFound, err := s.crossRate(ctx, on, native, base)
	if err != nil {
		return entity.Rate{}, err
	}

	if crossedFound {
		return crossed, nil
	}

	return entity.Rate{}, noRate(native, base, on)
}

func (s *Service) crossRate(
	ctx context.Context,
	on time.Time,
	native, base string,
) (entity.Rate, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.CrossRate")
	defer endSpan()

	toBase, found, err := s.eurPer(ctx, base, on)
	if err != nil || !found {
		return entity.Rate{}, false, err
	}

	toNative, found, err := s.eurPer(ctx, native, on)
	if err != nil || !found {
		return entity.Rate{}, false, err
	}

	numerator, err := entity.ParseRate(toBase.Rate)
	if err != nil {
		return entity.Rate{}, false, err
	}

	denominator, err := entity.ParseRate(toNative.Rate)
	if err != nil {
		return entity.Rate{}, false, err
	}

	return entity.Rate{
		Base:   native,
		Quote:  base,
		OnDate: olderDay(toBase.OnDate, toNative.OnDate),
		Rate:   new(big.Rat).Quo(numerator, denominator).FloatString(crossRatePrecision),
		Source: constant.FXSourceCached,
	}, true, nil
}

func (s *Service) eurPer(ctx context.Context, code string, on time.Time) (entity.Rate, bool, error) {
	if code == eurCode {
		return entity.Rate{
			Base:   eurCode,
			Quote:  eurCode,
			OnDate: on,
			Rate:   "1",
			Source: constant.FXSourceIdentity,
		}, true, nil
	}

	return s.rates.Rate(ctx, eurCode, code, on)
}

func (s *Service) List(
	ctx context.Context,
	filter entity.EntryFilter,
) ([]entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.List")
	defer endSpan()

	return s.entries.ListEntries(ctx, filter)
}

func (s *Service) SuggestNotes(
	ctx context.Context,
	query string,
	limit int,
) ([]entity.NoteSuggestion, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.SuggestNotes")
	defer endSpan()

	return s.entries.SuggestNotes(ctx, query, limit)
}

func (s *Service) Get(ctx context.Context, ref string) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.Get")
	defer endSpan()

	entry, found, err := s.entries.EntryByRef(ctx, ref)
	if err != nil {
		return entity.Entry{}, err
	}

	if !found {
		return entity.Entry{}, fmt.Errorf("%w: entry %s", entity.ErrNotFound, ref)
	}

	return entry, nil
}

func (s *Service) Reverse(ctx context.Context, ref, reason string) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.Reverse")
	defer endSpan()

	reversal, err := s.entries.ReverseEntry(ctx, ref, reason, s.clock.Now())
	if err != nil {
		return entity.Entry{}, err
	}

	return reversal, nil
}

func (s *Service) Reconcile(ctx context.Context, ref string, reconciled bool) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.Reconcile")
	defer endSpan()

	return s.entries.SetEntryReconciled(ctx, ref, reconciled, s.clock.Now())
}

func (s *Service) ReconcileMany(
	ctx context.Context,
	refs []string,
	reconciled bool,
) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.ReconcileMany")
	defer endSpan()

	return s.entries.ReconcileEntries(ctx, refs, reconciled, s.clock.Now())
}

// AmendInput is an in-place edit: the day the entry counts for and the note beside it. Postings
// are absent on purpose — moving money is a reversal, correcting the text is not.
type AmendInput struct {
	OccurredOn *time.Time
	Note       *string
	PayeeRef   *string
}

// Amend edits the entry itself. Nothing is reversed and no second row appears, because the money
// did not move: only the day it is filed under and the words beside it.

func (s *Service) Reclassify(ctx context.Context, refs []string, categoryRef string) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.Reclassify")
	defer endSpan()

	account, found, err := s.accountFor(ctx, categoryRef)
	if err != nil {
		return 0, err
	}

	if !found {
		return 0, fmt.Errorf("%w: account %s", entity.ErrNotFound, categoryRef)
	}

	if account.Kind != constant.AccountKindExpense && account.Kind != constant.AccountKindIncome {
		return 0, fmt.Errorf("%w: account %s is %s, not a category",
			entity.ErrInvalidPostings, categoryRef, account.Kind)
	}

	if account.ArchivedAt != nil {
		return 0, fmt.Errorf("%w: account %s", entity.ErrArchived, categoryRef)
	}

	return s.entries.ReclassifyEntries(ctx, refs, categoryRef)
}

func (s *Service) Amend(ctx context.Context, ref string, in AmendInput) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.Amend")
	defer endSpan()

	original, err := s.Get(ctx, ref)
	if err != nil {
		return entity.Entry{}, err
	}

	if original.ReversedAt != nil {
		return entity.Entry{}, fmt.Errorf("%w: entry %s is reversed", entity.ErrInvalidState, ref)
	}

	occurredOn := original.OccurredOn
	if in.OccurredOn != nil {
		occurredOn = *in.OccurredOn
	}

	note := original.Note
	if in.Note != nil {
		note = *in.Note
	}

	if original.ReversalOfRef != "" {
		return entity.Entry{}, fmt.Errorf(
			"%w: entry %s is the reversal of %s, so change that entry instead",
			entity.ErrInvalidState, ref, original.ReversalOfRef,
		)
	}

	if in.PayeeRef != nil && *in.PayeeRef != "" {
		if payeeErr := s.requirePayee(ctx, *in.PayeeRef); payeeErr != nil {
			return entity.Entry{}, payeeErr
		}
	}

	updated, found, err := s.entries.AmendEntry(ctx, ref, occurredOn, note, in.PayeeRef)
	if err != nil {
		return entity.Entry{}, err
	}

	if !found {
		return entity.Entry{}, fmt.Errorf("%w: entry %s", entity.ErrNotFound, ref)
	}

	return updated, nil
}

func (s *Service) Correct(ctx context.Context, ref string, in CorrectInput) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.Correct")
	defer endSpan()

	original, err := s.Get(ctx, ref)
	if err != nil {
		return entity.Entry{}, err
	}

	if original.ReversedAt != nil {
		return entity.Entry{}, fmt.Errorf("%w: entry %s is reversed", entity.ErrInvalidState, ref)
	}

	occurredOn := original.OccurredOn
	if in.OccurredOn != nil {
		occurredOn = *in.OccurredOn
	}

	note := original.Note
	if in.Note != nil {
		note = *in.Note
	}

	if original.ReversalOfRef != "" {
		return entity.Entry{}, fmt.Errorf(
			"%w: entry %s is the reversal of %s, so change that entry instead",
			entity.ErrInvalidState, ref, original.ReversalOfRef,
		)
	}

	nativeCurrency, baseCurrency, err := s.currencyPair(ctx, original.Currency)
	if err != nil {
		return entity.Entry{}, err
	}

	built, err := s.buildPostings(ctx, PostInput{
		OccurredOn: occurredOn,
		Currency:   original.Currency,
		Postings:   correctionPostings(original, in.Postings),
	}, nativeCurrency, baseCurrency)
	if err != nil {
		return entity.Entry{}, err
	}

	payeeRef, err := s.correctedPayee(ctx, original, in.PayeeRef)
	if err != nil {
		return entity.Entry{}, err
	}

	if samePostings(original.Postings, in.Postings, built) {
		return s.Amend(ctx, ref, AmendInput{
			OccurredOn: &occurredOn, Note: &note, PayeeRef: in.PayeeRef,
		})
	}

	replacement, err := entity.NewEntry(entity.Entry{
		OccurredOn:       occurredOn,
		PayeeRef:         payeeRef,
		RecurringRuleRef: original.RecurringRuleRef,
		Note:             note,
		Currency:         original.Currency,
		Source:           constant.EntrySourceAdjustment,
		Postings:         built,
	})
	if err != nil {
		return entity.Entry{}, err
	}

	return s.entries.ReplaceEntry(ctx, ref, replacement, correctionReason(in.Reason, ref), s.clock.Now())
}

func (s *Service) currencyPair(
	ctx context.Context,
	native string,
) (entity.Currency, entity.Currency, error) {
	baseCode, err := s.base.BaseCurrency(ctx)
	if err != nil {
		return entity.Currency{}, entity.Currency{}, fmt.Errorf("base currency: %w", err)
	}

	nativeCurrency, err := entity.CurrencyByCode(native)
	if err != nil {
		return entity.Currency{}, entity.Currency{}, err
	}

	baseCurrency, err := entity.CurrencyByCode(baseCode)
	if err != nil {
		return entity.Currency{}, entity.Currency{}, err
	}

	return nativeCurrency, baseCurrency, nil
}

func (s *Service) correctedPayee(
	ctx context.Context,
	original entity.Entry,
	patch *string,
) (string, error) {
	if patch == nil {
		return original.PayeeRef, nil
	}

	if *patch != "" {
		if err := s.requirePayee(ctx, *patch); err != nil {
			return "", err
		}
	}

	return *patch, nil
}

// samePostings is the line between an edit and a correction: the same accounts, the same native
// amounts, and no explicit rate the entry does not already carry. A client that sends a different
// `fx_rate` is moving money, so it must take the reversal rather than be silently ignored.

func (s *Service) requirePayee(ctx context.Context, ref string) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.RequirePayee")
	defer endSpan()

	payee, found, err := s.payees.PayeeByRef(ctx, ref)
	if err != nil {
		return fmt.Errorf("payee: %w", err)
	}

	if !found {
		return fmt.Errorf("%w: payee %s", entity.ErrNotFound, ref)
	}

	if payee.ArchivedAt != nil {
		return fmt.Errorf("%w: payee %s", entity.ErrArchived, ref)
	}

	return nil
}

func (s *Service) accountFor(ctx context.Context, ref string) (entity.Account, bool, error) {
	return s.accounts.AccountByRef(ctx, ref)
}
