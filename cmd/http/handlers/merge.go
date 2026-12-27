package handlers

import (
	"context"
	"fmt"
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type mergeRequest struct {
	FromRef string `example:"01a2236dbe097ea99121ca1189f8b0c3" json:"from_ref" pattern:"^[0-9a-f]{32}$" validate:"required,ref"`
	ToRef   string `example:"01a2236dfb0b7dfe94cf16f616a37dbf" json:"to_ref"   pattern:"^[0-9a-f]{32}$" validate:"required,ref"`
}

type payeeMergeRequest struct {
	FromRef        string `example:"01a2236dbe097ea99121ca1189f8b0c3" json:"from_ref" pattern:"^[0-9a-f]{32}$" validate:"required,ref"`
	ToRef          string `example:"01a2236dfb0b7dfe94cf16f616a37dbf" json:"to_ref"   pattern:"^[0-9a-f]{32}$" validate:"required,ref"`
	RelabelEntries bool   `json:"relabel_entries,omitempty"`
}

type mergeResponse struct {
	Moved   int    `json:"moved"`
	FromRef string `json:"from_ref"`
	ToRef   string `json:"to_ref"`
}

// @Summary     Fold one account into another
// @Description Folds one account into another without touching the ledger: every reference the next write would read — `payees.default_account_ref`, `payees.default_category_ref`, `categorization_rules.account_ref`, `recurring_rules.account_ref`, `recurring_rules.category_ref`, a draft `import_rows` ref and a child account's `parent_ref` — is repointed at the survivor, then the source is archived. Postings keep their own ref, so the ledger and every reconciled figure read exactly as before. Both rows are journaled with action `merge` (`{into_ref, rows}`). Refused when the two rows are the same, when either is archived, or when the kinds differ.
// @Tags        accounts
// @Accept      json
// @Param       body body mergeRequest true "the source and the survivor"
// @Produce     json
// @Success     200 {object} mergeResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "invalid_state"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/accounts/merge [post]
func (s *Server) MergeAccounts(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Accounts.Merge")
	defer endSpan()

	var request mergeRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	from, ok := s.mergeSource(ctx, w, request.FromRef, request.ToRef)
	if !ok {
		return
	}

	into, ok := s.mergeTarget(ctx, w, request.ToRef)
	if !ok {
		return
	}

	if from.Kind != into.Kind {
		httpx.WriteError(w, http.StatusConflict, "invalid_state", fmt.Sprintf(
			"%v: %s is %s and %s is %s", entity.ErrInvalidState, from.Name, from.Kind, into.Name, into.Kind))

		return
	}

	moved, err := s.deps.Accounts.MergeAccounts(ctx, from, into)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, mergeResponse{Moved: moved, FromRef: from.Ref, ToRef: into.Ref})
}

// @Summary     Fold one payee into another
// @Description Folds one payee into another: `recurring_rules.payee_ref` and a draft `import_rows.payee_ref` are repointed at the survivor, the source is archived, and both rows are journaled with action `merge`. `relabel_entries: true` also repoints `entries.payee_ref` so existing history reads the survivor; omit it and entries keep the payee they were written with.
// @Tags        payees
// @Accept      json
// @Param       body body mergeRequest true "the source and the survivor"
// @Produce     json
// @Success     200 {object} mergeResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "invalid_state"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/payees/merge [post]
func (s *Server) MergePayees(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Payees.Merge")
	defer endSpan()

	var request payeeMergeRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	if !mergeable(mergeRequest{FromRef: request.FromRef, ToRef: request.ToRef}, w) {
		return
	}

	from, found, err := s.deps.Payees.PayeeByRef(ctx, request.FromRef)
	if err != nil || !found {
		writeMergeMissing(ctx, w, "payee", request.FromRef, err)

		return
	}

	into, found, err := s.deps.Payees.PayeeByRef(ctx, request.ToRef)
	if err != nil || !found {
		writeMergeMissing(ctx, w, "payee", request.ToRef, err)

		return
	}

	if from.ArchivedAt != nil || into.ArchivedAt != nil {
		writeMergeArchived(w)

		return
	}

	moved, err := s.deps.Payees.MergePayees(ctx, from, into, request.RelabelEntries)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, mergeResponse{Moved: moved, FromRef: from.Ref, ToRef: into.Ref})
}

func (s *Server) mergeSource(
	ctx context.Context,
	w http.ResponseWriter,
	fromRef, toRef string,
) (entity.Account, bool) {
	if fromRef == toRef {
		httpx.WriteError(w, http.StatusConflict, "invalid_state",
			fmt.Sprintf("%v: a row cannot absorb itself", entity.ErrInvalidState))

		return entity.Account{}, false
	}

	account, found, err := s.deps.Accounts.AccountByRef(ctx, fromRef)
	if err != nil || !found {
		writeMergeMissing(ctx, w, "account", fromRef, err)

		return entity.Account{}, false
	}

	if account.ArchivedAt != nil {
		writeMergeArchived(w)

		return entity.Account{}, false
	}

	return account, true
}

func (s *Server) mergeTarget(
	ctx context.Context,
	w http.ResponseWriter,
	ref string,
) (entity.Account, bool) {
	account, found, err := s.deps.Accounts.AccountByRef(ctx, ref)
	if err != nil || !found {
		writeMergeMissing(ctx, w, "account", ref, err)

		return entity.Account{}, false
	}

	if account.ArchivedAt != nil {
		writeMergeArchived(w)

		return entity.Account{}, false
	}

	return account, true
}

func mergeable(request mergeRequest, w http.ResponseWriter) bool {
	if request.FromRef != request.ToRef {
		return true
	}

	httpx.WriteError(w, http.StatusConflict, "invalid_state",
		fmt.Sprintf("%v: a row cannot absorb itself", entity.ErrInvalidState))

	return false
}

func writeMergeArchived(w http.ResponseWriter) {
	httpx.WriteError(w, http.StatusConflict, "invalid_state",
		fmt.Sprintf("%v: an archived row neither merges nor absorbs", entity.ErrInvalidState))
}

func writeMergeMissing(ctx context.Context, w http.ResponseWriter, kind, ref string, err error) {
	if err != nil {
		httpx.WriteServerError(w, "internal error", httpx.RequestID(ctx))

		return
	}

	httpx.WriteError(w, http.StatusNotFound, "not_found",
		fmt.Sprintf("%v: %s %s", entity.ErrNotFound, kind, ref))
}
