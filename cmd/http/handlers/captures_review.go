package handlers

import (
	"context"
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
)

func (s *Server) patchApprove(
	ctx context.Context,
	w http.ResponseWriter,
	ref string,
	request capturePatchRequest,
) {
	if !requireScopes(ctx, w, constant.ScopeEntriesWrite) {
		return
	}

	if request.PayeeRef != "" && (request.Learn == nil || *request.Learn) &&
		!requireScopes(ctx, w, constant.ScopePayeesWrite) {
		return
	}

	s.approveCapture(ctx, w, ref, request)
}

func (s *Server) retryCapture(ctx context.Context, w http.ResponseWriter, ref string) {
	capture, err := s.deps.Captures.Retry(ctx, ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toCaptureResponse(capture))
}

func (s *Server) patchMatch(
	ctx context.Context,
	w http.ResponseWriter,
	ref string,
	request capturePatchRequest,
) {
	if !requireScopes(ctx, w, constant.ScopeEntriesRead) {
		return
	}

	s.matchCapture(ctx, w, ref, request)
}

func (s *Server) matchCapture(
	ctx context.Context,
	w http.ResponseWriter,
	ref string,
	request capturePatchRequest,
) {
	if request.EntryRef == "" {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_request", "match needs an entry_ref")

		return
	}

	_, capture, err := s.deps.Captures.Approve(ctx, ref, captures.ApproveInput{EntryRef: request.EntryRef})
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toCaptureResponse(capture))
}

func (s *Server) approveCapture(
	ctx context.Context,
	w http.ResponseWriter,
	ref string,
	request capturePatchRequest,
) {
	approval := captureApprove{
		OccurredOn: request.OccurredOn,
		Currency:   request.Currency,
		Postings:   request.Postings,
	}

	if err := validating.Struct(approval); err != nil {
		writeInvalid(w, err)

		return
	}

	occurredOn, err := validating.Day(approval.OccurredOn, "occurred_on")
	if err != nil {
		writeInvalid(w, err)

		return
	}

	postings, err := toCapturePostingInputs(approval.Postings)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_request", err.Error())

		return
	}

	entry, capture, err := s.deps.Captures.Approve(ctx, ref, captures.ApproveInput{
		OccurredOn: occurredOn,
		Note:       request.Note,
		Currency:   approval.Currency,
		PayeeRef:   request.PayeeRef,
		Postings:   postings,
	})
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	s.rememberCategory(ctx, request, postings)

	entryBody, err := s.entryResponse(ctx, entry)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusCreated, captureApprovedResponse{
		Entry:   entryBody,
		Capture: toCaptureResponse(capture),
	})
}

func (s *Server) rejectCapture(
	ctx context.Context,
	w http.ResponseWriter,
	ref string,
	request capturePatchRequest,
) {
	capture, err := s.deps.Captures.Reject(ctx, ref, request.Reason)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toCaptureResponse(capture))
}

func (s *Server) rememberCategory(
	ctx context.Context,
	request capturePatchRequest,
	postings []captures.PostingInput,
) {
	if request.PayeeRef == "" || (request.Learn != nil && !*request.Learn) {
		return
	}

	payee, found, err := s.deps.Payees.PayeeByRef(ctx, request.PayeeRef)
	if err != nil || !found || payee.DefaultCategoryRef != "" {
		return
	}

	var categories []string

	for _, posting := range postings {
		account, ok, accountErr := s.deps.Accounts.AccountByRef(ctx, posting.AccountRef)
		if accountErr != nil {
			return
		}

		if ok && isCategoryKind(account.Kind) {
			categories = append(categories, account.Ref)
		}
	}

	// a split names no single category, and a guess here would become this payee's default
	if len(categories) != 1 {
		return
	}

	s.rememberCategoryFor(ctx, payee.Ref, categories[0])
}

func isCategoryKind(kind string) bool {
	return kind == constant.AccountKindExpense || kind == constant.AccountKindIncome
}
