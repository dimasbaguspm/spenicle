package handlers

import (
	"context"
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/idem"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
)

// @Summary     Reverse an entry or correct it
// @Description One body action per call: `reverse: true` writes the reversal (the original stays); reversing a reversal entry undoes the pair, restores the original and writes a compensating entry, `reconciled: true|false` ticks the entry off against the statement or takes the tick back (it moves no money and writes one journal row; a row of a reversal pair takes the tick back but is never ticked), and an **edit** carries any of `payee_ref`, `occurred_on`, `note` and `postings` together. An edit whose postings match the entry's own is written in place (`update`); one that moves money is a correction: the original is reversed, a replacement is posted, and a reconciled entry is `409` until its tick is taken back.
// @Tags        entries
// @Accept      json
// @Param       body body entryPatchRequest true "the request body"
// @Produce     json
// @Param       ref path string true "entry ref"
// @Success     200 {object} entryResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody "invalid_request, invalid_postings, postings_not_balanced"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/entries/{ref} [patch]
func (s *Server) PatchEntry(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Entries.Patch")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	var request entryPatchRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	entry, ok := s.entryPatch(ctx, w, path.Ref, request)
	if !ok {
		return
	}

	body, err := s.entryResponse(ctx, entry)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, body)
}

func (s *Server) entryPatch(
	ctx context.Context,
	w http.ResponseWriter,
	ref string,
	request entryPatchRequest,
) (entity.Entry, bool) {
	action, ok := entryPatchAction(w, request)
	if !ok {
		return entity.Entry{}, false
	}

	return s.applyEntryPatch(ctx, w, ref, action, request)
}

func (s *Server) applyEntryPatch(
	ctx context.Context,
	w http.ResponseWriter,
	ref, action string,
	request entryPatchRequest,
) (entity.Entry, bool) {
	var (
		entry entity.Entry
		err   error
	)

	switch action {
	case entryPatchReverse:
		entry, err = s.deps.Ledger.Reverse(ctx, ref, request.Reason)
	case entryPatchReconcile:
		entry, err = s.deps.Ledger.Reconcile(ctx, ref, *request.Reconciled)
	case entryPatchAmend:
		input, ok := amendInput(w, request)
		if !ok {
			return entity.Entry{}, false
		}

		entry, err = s.deps.Ledger.Amend(ctx, ref, input)
	default:
		input, ok := correctionInput(w, request)
		if !ok {
			return entity.Entry{}, false
		}

		entry, err = s.deps.Ledger.Correct(ctx, ref, input)
	}

	if err != nil {
		s.writeClassified(ctx, w, err)

		return entity.Entry{}, false
	}

	return entry, true
}

// @Summary     Post one balanced entry
// @Description The only way money enters the ledger. Native and base sums must both be zero; a posting without `fx_rate` is converted with the resolved rate, and the result is rounded once, half away from zero. Replaying `idempotency_key` returns the stored entry with `200` instead of posting a second one.
// @Tags        entries
// @Accept      json
// @Param       body body postEntryRequest true "the request body"
// @Produce     json
// @Param       entry body postEntryRequest true "the entry to post"
// @Success     201 {object} entryResponse
// @Success     200 {object} entryResponse "the idempotency_key replayed a stored entry"
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody "unknown payee_ref"
// @Failure     422 {object} httpx.ErrorBody "postings_not_balanced, invalid_postings, unknown_currency, invalid_rate"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/entries [post]
func (s *Server) PostEntry(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Entries.Post")
	defer endSpan()

	var request postEntryRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	input, err := toPostInput(ctx, request)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	entry, created, err := s.deps.Ledger.Post(ctx, input)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}

	body, err := s.entryResponse(ctx, entry)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, status, body)
}

func toPostInput(ctx context.Context, request postEntryRequest) (ledger.PostInput, error) {
	occurredOn, err := validating.Day(request.OccurredOn, "occurred_on")
	if err != nil {
		return ledger.PostInput{}, err
	}

	postings, err := postingInputs(request.Postings)
	if err != nil {
		return ledger.PostInput{}, err
	}

	clientID := idem.Normalize(request.IdempotencyKey)
	if clientID == "" {
		minted, mintErr := idem.Mint(ctx)
		if mintErr != nil {
			return ledger.PostInput{}, mintErr
		}

		clientID = minted
	}

	return ledger.PostInput{
		IdempotencyKey: clientID,
		OccurredOn:     occurredOn,
		PayeeRef:       request.PayeeRef,
		Note:           request.Note,
		Currency:       request.Currency,
		Source:         request.Source,
		Postings:       postings,
	}, nil
}

func amendInput(w http.ResponseWriter, request entryPatchRequest) (ledger.AmendInput, bool) {
	input := ledger.AmendInput{Note: request.Note, PayeeRef: request.PayeeRef}

	if request.OccurredOn != "" {
		occurredOn, err := validating.Day(request.OccurredOn, "occurred_on")
		if err != nil {
			writeInvalid(w, err)

			return ledger.AmendInput{}, false
		}

		input.OccurredOn = &occurredOn
	}

	return input, true
}

func correctionInput(w http.ResponseWriter, request entryPatchRequest) (ledger.CorrectInput, bool) {
	input := ledger.CorrectInput{Note: request.Note, PayeeRef: request.PayeeRef, Reason: request.Reason}

	if request.OccurredOn != "" {
		occurredOn, err := validating.Day(request.OccurredOn, "occurred_on")
		if err != nil {
			writeInvalid(w, err)

			return ledger.CorrectInput{}, false
		}

		input.OccurredOn = &occurredOn
	}

	postings, err := postingInputs(request.Postings)
	if err != nil {
		writeInvalid(w, err)

		return ledger.CorrectInput{}, false
	}

	input.Postings = postings

	return input, true
}

func postingInputs(request []postingRequest) ([]ledger.PostingInput, error) {
	postings := make([]ledger.PostingInput, 0, len(request))

	for _, posting := range request {
		amount, err := validating.Money(posting.AmountMinor, "amount_minor")
		if err != nil {
			return nil, err
		}

		postings = append(postings, ledger.PostingInput{
			AccountRef:  posting.AccountRef,
			AmountMinor: amount,
			FXRate:      posting.FXRate,
			FXRateDate:  posting.FXRateDate,
		})
	}

	return postings, nil
}
