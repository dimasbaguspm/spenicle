package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type accountCreateRequest struct {
	Name       string             `json:"name"                  validate:"required,max=80"`
	Kind       string             `json:"kind"                  validate:"required,accountkind"`
	Currency   string             `json:"currency"              maxLength:"3"                   minLength:"3"            validate:"omitempty,currency"`
	ParentRef  string             `json:"parent_ref"            pattern:"^[0-9a-f]{32}$"        validate:"omitempty,ref"`
	Metadata   *json.RawMessage   `json:"metadata,omitempty"    swaggertype:"object"`
	CreditCard *creditCardRequest `json:"credit_card,omitempty"`
}

type accountPatchRequest struct {
	Name       *string            `json:"name,omitempty"        validate:"omitempty,max=80"`
	Icon       *string            `json:"icon,omitempty"        validate:"omitempty,max=32"`
	Metadata   *json.RawMessage   `json:"metadata,omitempty"    swaggertype:"object"`
	ParentRef  *string            `json:"parent_ref,omitempty"  pattern:"^[0-9a-f]{32}$"    validate:"omitempty,ref"`
	Archived   *bool              `json:"archived,omitempty"`
	CreditCard *creditCardRequest `json:"credit_card,omitempty"`
}

type accountDetailResponse struct {
	Ref        string              `json:"ref"                   pattern:"^[0-9a-f]{32}$"`
	Name       string              `json:"name"`
	Kind       string              `json:"kind"`
	Currency   string              `json:"currency"              maxLength:"3"            minLength:"3"`
	ParentRef  string              `json:"parent_ref,omitempty"  pattern:"^[0-9a-f]{32}$"`
	Icon       string              `json:"icon,omitempty"`
	Metadata   json.RawMessage     `json:"metadata,omitempty"    swaggertype:"object"`
	CreditCard *creditCardResponse `json:"credit_card,omitempty"`
	Archived   bool                `json:"archived"`
}

// @Summary     Create an account or a category
// @Description `kind` decides what it is: asset, liability, equity, expense or income. A missing `currency` inherits the base currency; a `parent_ref` must name an existing account. `credit_card` is accepted only on a liability account and is stored in `metadata.credit_card`.
// @Tags        accounts
// @Accept      json
// @Param       body body accountCreateRequest true "the request body"
// @Produce     json
// @Success     201 {object} accountDetailResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody "unknown_currency, unknown_reference"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/accounts [post]
func (s *Server) CreateAccount(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Accounts.Post")
	defer endSpan()

	var request accountCreateRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	currency := request.Currency
	if currency == "" {
		baseCurrency, err := s.deps.Settings.BaseCurrency(ctx)
		if err != nil {
			s.writeClassified(ctx, w, err)

			return
		}

		currency = baseCurrency
	}

	if _, err := entity.CurrencyByCode(currency); err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if !s.parentExists(ctx, w, request.ParentRef) {
		return
	}

	metadata, err := metadataOf(request.Metadata)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	var ok bool
	if metadata, ok = applyCreditCard(w, request.Kind, metadata, request.CreditCard); !ok {
		return
	}

	account, err := s.deps.Accounts.CreateAccountWithParent(
		ctx, request.Name, request.Kind, currency, request.ParentRef, metadata,
	)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusCreated, toAccountResponse(account))
}

func (s *Server) parentExists(ctx context.Context, w http.ResponseWriter, ref string) bool {
	if ref == "" {
		return true
	}

	if _, found, err := s.deps.Accounts.AccountByRef(ctx, ref); err != nil || !found {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "unknown_reference", "no account "+ref)

		return false
	}

	return true
}

// @Summary     Rename, re-icon, reparent or archive an account
// @Description Send absolute values only; an omitted field is left alone. Archiving is `archived: true` and never deletes the row. The seeded `Unsorted` account cannot be renamed and can be archived only while its balance is zero, and an account still used by an active, paused or suggested recurring rule cannot be archived (`409 in_use`). `credit_card` on a liability account replaces the card state block (`limit_minor`, `available_minor`, `on_hold_minor`, `used_minor`, `statement_balance_minor`, `statement_on`, `due_on`; `{}` clears it).
// @Tags        accounts
// @Accept      json
// @Param       body body accountPatchRequest true "the request body"
// @Produce     json
// @Param       ref path string true "32 lowercase hex ref"
// @Success     200 {object} accountDetailResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "duplicate, in_use"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/accounts/{ref} [patch]
func (s *Server) PatchAccount(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Accounts.Patch")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	var request accountPatchRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	account, found, err := s.deps.Accounts.AccountByRef(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if !found {
		httpx.WriteError(w, http.StatusNotFound, "not_found", "no account "+path.Ref)

		return
	}

	if !s.applyAccountPatchFields(ctx, w, &account, request) {
		return
	}

	updated, err := s.deps.Accounts.UpdateAccount(ctx, account)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toAccountResponse(updated))
}

func (s *Server) applyAccountPatchFields(
	ctx context.Context,
	w http.ResponseWriter,
	account *entity.Account,
	request accountPatchRequest,
) bool {
	if request.Name != nil {
		account.Name = *request.Name
	}

	if request.Icon != nil {
		account.Icon = *request.Icon
	}

	if !applyAccountMetadata(w, account, request.Metadata) {
		return false
	}

	var creditOK bool
	if account.Metadata, creditOK = applyCreditCard(
		w, account.Kind, account.Metadata, request.CreditCard,
	); !creditOK {
		return false
	}

	if request.ParentRef != nil {
		if !s.parentExists(ctx, w, *request.ParentRef) {
			return false
		}

		account.ParentRef = *request.ParentRef
	}

	if request.Archived != nil {
		account.ArchivedAt = archivedAt(*request.Archived)
	}

	return true
}

func applyAccountMetadata(w http.ResponseWriter, account *entity.Account, raw *json.RawMessage) bool {
	if raw == nil {
		return true
	}

	metadata, err := metadataOf(raw)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return false
	}

	account.Metadata = metadata

	return true
}

func toAccountResponse(account entity.Account) accountDetailResponse {
	return accountDetailResponse{
		Ref:        account.Ref,
		Name:       account.Name,
		Kind:       account.Kind,
		Currency:   account.Currency,
		ParentRef:  account.ParentRef,
		Icon:       account.Icon,
		Metadata:   metadataValue(account.Metadata),
		CreditCard: creditCardValue(account.Metadata),
		Archived:   account.ArchivedAt != nil,
	}
}

func archivedAt(archived bool) *time.Time {
	if !archived {
		return nil
	}

	now := time.Now().UTC()

	return &now
}

// @Summary     Every account with the balance the ledger implies
// @Description Balances are in the account's own currency, `base_amount_minor` in the base currency. Filters widen: a `* list` parameter takes comma-separated values.
// @Tags        accounts
// @Produce     json
// @Param       query query string false "substring of the name"
// @Param       refs query string false "account refs, comma-separated"
// @Param       currency query string false "ISO 4217"
// @Param       kind query string false "asset, liability, equity, expense, income"
// @Param       parent_ref query string false "children of this account"
// @Param       archived query string false "true only archived, false only live"
// @Param       cursor query string false "return accounts after this ref"
// @Param       limit query int false "max 200, default 50"
// @Success     200 {object} object{accounts=[]accountResponse,meta=list.Meta}
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/accounts [get]
func (s *Server) ListAccounts(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Accounts.List")
	defer endSpan()

	filter, ok := bindListParams(w, r, s.location, accountFilter)
	if !ok {
		return
	}

	on := time.Now().In(s.location)

	balances, err := s.deps.Accounts.BalancesByAccount(ctx, on)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	reconciled, err := s.deps.Accounts.ReconciledByAccount(ctx, on)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	writeList(
		ctx, w, s, "accounts", filter.Limit,
		func() ([]entity.Account, error) { return s.deps.Accounts.ListAccounts(ctx, filter) },
		func(account entity.Account) string { return account.Ref },
		func(account entity.Account) accountResponse { return accountRow(account, balances, reconciled) },
	)
}

func (s *Server) accountResponses(
	ctx context.Context,
	accounts []entity.Account,
) ([]accountResponse, error) {
	on := time.Now().In(s.location)

	balances, err := s.deps.Accounts.BalancesByAccount(ctx, on)
	if err != nil {
		return nil, err
	}

	reconciled, err := s.deps.Accounts.ReconciledByAccount(ctx, on)
	if err != nil {
		return nil, err
	}

	out := make([]accountResponse, 0, len(accounts))

	for _, account := range accounts {
		out = append(out, accountRow(account, balances, reconciled))
	}

	return out, nil
}

func accountRow(
	account entity.Account,
	balances, reconciled map[string]int64,
) accountResponse {
	return accountResponse{
		Ref:             account.Ref,
		Name:            account.Name,
		Kind:            account.Kind,
		Currency:        account.Currency,
		BaseAmountMinor: strconv.FormatInt(balances[account.Ref], 10),
		ReconciledMinor: strconv.FormatInt(reconciled[account.Ref], 10),
		ParentRef:       account.ParentRef,
		Icon:            account.Icon,
		Metadata:        metadataValue(account.Metadata),
		CreditCard:      creditCardValue(account.Metadata),
		Archived:        account.ArchivedAt != nil,
	}
}
