package handlers

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"strconv"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/list"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
)

type postingRequest struct {
	AccountRef  string `json:"account_ref"       pattern:"^[0-9a-f]{32}$"       validate:"required,ref"`
	AmountMinor string `json:"amount_minor"      pattern:"^[+-]?[0-9]+$"        validate:"required,money"`
	FXRate      string `json:"fx_rate,omitempty" pattern:"^[0-9]+(\\.[0-9]+)?$" validate:"omitempty,rate"`
	FXRateDate  string `format:"date"            json:"fx_rate_date,omitempty"  validate:"omitempty,datestr"`
}

type postEntryRequest struct {
	IdempotencyKey string           `json:"idempotency_key,omitempty"                          validate:"omitempty,max=64"`
	OccurredOn     string           `format:"date"                                             json:"occurred_on"             validate:"required,datestr"`
	PayeeRef       string           `json:"payee_ref,omitempty"                                pattern:"^[0-9a-f]{32}$"       validate:"omitempty,ref"`
	Note           string           `json:"note,omitempty"                                     maxLength:"2000"               validate:"max=2000"`
	Currency       string           `json:"currency"                                           maxLength:"3"                  minLength:"3"               validate:"required,currency"`
	Source         string           `enums:"manual,share,email,statement,recurring,adjustment" json:"source,omitempty"        validate:"omitempty,source"`
	Postings       []postingRequest `json:"postings"                                           validate:"required,min=2,dive"`
}

type accountSummary struct {
	Ref  string `json:"ref"                                    pattern:"^[0-9a-f]{32}$"`
	Name string `json:"name"`
	Kind string `enums:"asset,liability,equity,expense,income" json:"kind"`
}

type payeeSummary struct {
	Ref  string `json:"ref"  pattern:"^[0-9a-f]{32}$"`
	Name string `json:"name"`
}

type postingResponse struct {
	Account         accountSummary `json:"account"`
	AccountRef      string         `json:"account_ref"                 pattern:"^[0-9a-f]{32}$"`
	AmountMinor     string         `json:"amount_minor"                pattern:"^[+-]?[0-9]+$"`
	BaseAmountMinor string         `json:"base_amount_minor"           pattern:"^[+-]?[0-9]+$"`
	FXRate          string         `json:"fx_rate"                     pattern:"^[0-9]+(\\.[0-9]+)?$"`
	FXSource        string         `enums:"identity,manual,ecb,cached" json:"fx_source"`
}

type entryResponse struct {
	Ref                    string            `json:"ref"                                                pattern:"^[0-9a-f]{32}$"`
	IdempotencyKey         string            `json:"idempotency_key,omitempty"`
	OccurredOn             string            `format:"date"                                             json:"occurred_on"`
	Currency               string            `json:"currency"                                           maxLength:"3"                  minLength:"3"`
	Source                 string            `enums:"manual,share,email,statement,recurring,adjustment" json:"source"`
	Note                   string            `json:"note,omitempty"`
	Payee                  *payeeSummary     `json:"payee,omitempty"`
	ReversedAt             string            `format:"date-time"                                        json:"reversed_at,omitempty"`
	ReconciledAt           string            `format:"date-time"                                        json:"reconciled_at,omitempty"`
	ReversalOfRef          string            `json:"reversal_of_ref,omitempty"                          pattern:"^[0-9a-f]{32}$"`
	RecurringRuleRef       string            `json:"recurring_rule_ref,omitempty"                       pattern:"^[0-9a-f]{32}$"`
	ReversedByRef          string            `json:"reversed_by_ref,omitempty"                          pattern:"^[0-9a-f]{32}$"`
	Postings               []postingResponse `json:"postings"`
	RunningBalanceMinor    string            `json:"running_balance_minor,omitempty"                    pattern:"^[+-]?[0-9]+$"`
	ReconciledBalanceMinor string            `json:"reconciled_balance_minor,omitempty"                 pattern:"^[+-]?[0-9]+$"`
}

type entryPatchRequest struct {
	Reverse    *bool            `json:"reverse,omitempty"`
	Reason     string           `json:"reason,omitempty"     validate:"max=2000"`
	PayeeRef   *string          `json:"payee_ref,omitempty"  pattern:"^[0-9a-f]{32}$"        validate:"omitempty,ref"`
	OccurredOn string           `format:"date"               json:"occurred_on,omitempty"    validate:"omitempty,datestr"`
	Note       *string          `json:"note,omitempty"       validate:"omitempty,max=2000"`
	Postings   []postingRequest `json:"postings,omitempty"   validate:"omitempty,min=2,dive"`
	Reconciled *bool            `json:"reconciled,omitempty"`
}

// @Summary     List the ledger, newest first
// @Description Filters widen the result: every `* list` parameter takes one value or many, comma-separated. `amount_min` and `amount_max` compare the absolute base-currency posting amount. A `limit` above 200 is refused, never clamped.
// @Tags        entries
// @Produce     json
// @Param       from        query string false "occurred_on >= from; YYYY-MM-DD or YYYY-MM-DDTHH:MM in APP_TIMEZONE"
// @Param       to          query string false "occurred_on <= to; a bare date covers the whole day"
// @Param       account_ref query string false "account refs, comma-separated"
// @Param       payee_ref   query string false "payee refs, comma-separated"
// @Param       source      query string false "entry sources, comma-separated"
// @Param       currency    query string false "ISO 4217 of the entry"
// @Param       query       query string false "substring of the note or of the payee name"
// @Param       refs        query string false "entry refs, comma-separated"
// @Param       reversed      query string false "true the reversal pairs, false only live entries, absent both"
// @Param       reconciled    query string false "true only reconciled entries, false only unreconciled ones, absent both"
// @Param       amount_min  query string false "smallest absolute posting amount to match"
// @Param       amount_max  query string false "largest absolute posting amount to match"
// @Param       cursor      query string false "return entries older than the entry with that ref"
// @Param       with_balance query string false "true (with exactly one account_ref) adds each entry's running_balance_minor"
// @Param       limit       query int    false "page size" default(50) minimum(1) maximum(200)
// @Success     200 {object} object{entries=[]entryResponse,meta=list.Meta}
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/entries [get]
func (s *Server) ListEntries(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Entries.List")
	defer endSpan()

	filter, ok := bindListParams(w, r, s.location, entryFilter)
	if !ok {
		return
	}

	items, err := s.deps.Ledger.List(ctx, filter)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	page, meta := list.Paginate(items, filter.Limit,
		func(entry entity.Entry) string { return entry.Ref })

	names, err := s.displayNames(ctx, page...)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	rows := make([]entryResponse, 0, len(page))
	for _, entry := range page {
		rows = append(rows, toEntryResponse(entry, names))
	}

	list.Write(w, "entries", rows, meta)
}

// @Summary     One entry with its postings
// @Description A reversed entry still answers and carries `reversed_at`; its replacement carries `reversal_of_ref`, and `reversed` treats the two halves as one pair.
// @Tags        entries
// @Produce     json
// @Param       ref path string true "entry ref"
// @Success     200 {object} entryResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/entries/{ref} [get]
func (s *Server) GetEntry(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Entries.Get")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	entry, err := s.deps.Ledger.Get(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	body, err := s.entryResponse(ctx, entry)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, body)
}

type noteSuggestQuery struct {
	Q     string `query:"q"     validate:"omitempty,max=200"`
	Limit int64  `query:"limit" validate:"omitempty,gte=1,lte=20"`
}

type noteSuggestionResponse struct {
	Note   string `json:"note"`
	Uses   int    `json:"uses"`
	LastOn string `format:"date" json:"last_on"`
}

type noteSuggestResponse struct {
	Notes []noteSuggestionResponse `json:"notes"`
}

const defaultNoteSuggestLimit = 8

// @Summary     Notes already used in live entries, most used first
// @Description Case-insensitive substring match on the notes of live entries (reversed and correcting entries are skipped): most used first, then most recent. An empty `q` lists the notes used most.
// @Tags        entries
// @Produce     json
// @Param       q     query string false "substring of a note, max 200"
// @Param       limit query int    false "max 20, default 8"
// @Success     200 {object} noteSuggestResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/notes/suggestions [get]
func (s *Server) SuggestNotes(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Entries.SuggestNotes")
	defer endSpan()

	query, ok := bindQueryOrFail[noteSuggestQuery](w, r)
	if !ok {
		return
	}

	limit := int(query.Limit)
	if limit == 0 {
		limit = defaultNoteSuggestLimit
	}

	suggestions, err := s.deps.Ledger.SuggestNotes(ctx, query.Q, limit)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	rows := make([]noteSuggestionResponse, 0, len(suggestions))
	for _, suggestion := range suggestions {
		rows = append(rows, noteSuggestionResponse{
			Note:   suggestion.Note,
			Uses:   suggestion.Uses,
			LastOn: suggestion.LastOn.Format(constant.DateLayout),
		})
	}

	httpx.WriteJSON(w, http.StatusOK, noteSuggestResponse{Notes: rows})
}

type displayNames struct {
	accounts map[string]entity.Account
	payees   map[string]entity.Payee
}

func (s *Server) displayNames(ctx context.Context, entries ...entity.Entry) (displayNames, error) {
	accountRefs := make(map[string]struct{})
	payeeRefs := make(map[string]struct{})

	for _, entry := range entries {
		if entry.PayeeRef != "" {
			payeeRefs[entry.PayeeRef] = struct{}{}
		}

		for _, posting := range entry.Postings {
			if posting.AccountRef != "" {
				accountRefs[posting.AccountRef] = struct{}{}
			}
		}
	}

	names := displayNames{
		accounts: make(map[string]entity.Account, len(accountRefs)),
		payees:   make(map[string]entity.Payee, len(payeeRefs)),
	}

	accountList := sortedKeys(accountRefs)
	for start := 0; start < len(accountList); start += list.MaxLimit {
		chunk := accountList[start:min(start+list.MaxLimit, len(accountList))]

		accounts, err := s.deps.Accounts.ListAccounts(ctx, entity.AccountFilter{
			Refs: chunk, Limit: len(chunk),
		})
		if err != nil {
			return displayNames{}, err
		}

		for _, account := range accounts {
			names.accounts[account.Ref] = account
		}
	}

	payeeList := sortedKeys(payeeRefs)
	for start := 0; start < len(payeeList); start += list.MaxLimit {
		chunk := payeeList[start:min(start+list.MaxLimit, len(payeeList))]

		payees, err := s.deps.Payees.ListPayees(ctx, entity.PayeeFilter{
			Refs: chunk, Limit: len(chunk),
		})
		if err != nil {
			return displayNames{}, err
		}

		for _, payee := range payees {
			names.payees[payee.Ref] = payee
		}
	}

	return names, nil
}

func sortedKeys(values map[string]struct{}) []string {
	out := make([]string, 0, len(values))
	for value := range values {
		out = append(out, value)
	}

	slices.Sort(out)

	return out
}

func (s *Server) entryResponse(ctx context.Context, entry entity.Entry) (entryResponse, error) {
	names, err := s.displayNames(ctx, entry)
	if err != nil {
		return entryResponse{}, err
	}

	return toEntryResponse(entry, names), nil
}

func toEntryResponse(entry entity.Entry, names displayNames) entryResponse {
	out := entryResponse{
		Ref:            entry.Ref,
		IdempotencyKey: entry.IdempotencyKey,
		OccurredOn:     entry.OccurredOn.Format(constant.DateLayout),
		Currency:       entry.Currency,
		Source:         entry.Source,
		Note:           entry.Note,
	}

	if entry.RunningBalanceMinor != nil {
		out.RunningBalanceMinor = strconv.FormatInt(*entry.RunningBalanceMinor, 10)
	}

	if entry.ReconciledBalanceMinor != nil {
		out.ReconciledBalanceMinor = strconv.FormatInt(*entry.ReconciledBalanceMinor, 10)
	}

	if entry.ReversedAt != nil {
		out.ReversedAt = entry.ReversedAt.Format(constant.TimestampLayout)
	}

	if entry.ReconciledAt != nil {
		out.ReconciledAt = entry.ReconciledAt.Format(constant.TimestampLayout)
	}

	out.ReversalOfRef = entry.ReversalOfRef
	out.RecurringRuleRef = entry.RecurringRuleRef
	out.ReversedByRef = entry.ReversedByRef

	if entry.PayeeRef != "" {
		if payee, ok := names.payees[entry.PayeeRef]; ok {
			out.Payee = &payeeSummary{Ref: payee.Ref, Name: payee.Name}
		}
	}

	for _, posting := range entry.Postings {
		account := accountSummary{Ref: posting.AccountRef}
		if known, ok := names.accounts[posting.AccountRef]; ok {
			account.Name = known.Name
			account.Kind = known.Kind
		}

		out.Postings = append(out.Postings, postingResponse{
			Account:         account,
			AccountRef:      posting.AccountRef,
			AmountMinor:     strconv.FormatInt(posting.AmountMinor, 10),
			BaseAmountMinor: strconv.FormatInt(posting.BaseAmountMinor, 10),
			FXRate:          posting.FXRate,
			FXSource:        posting.FXSource,
		})
	}

	return out
}

func classify(err error) (int, string) {
	for _, mapping := range errorMappings {
		if errors.Is(err, mapping.err) {
			return mapping.status, mapping.code
		}
	}

	return http.StatusInternalServerError, "internal_error"
}

type errorMapping struct {
	err    error
	status int
	code   string
}

var errorMappings = []errorMapping{ //nolint:gochecknoglobals // read-only table
	{entity.ErrZeroSum, http.StatusUnprocessableEntity, "postings_not_balanced"},
	{entity.ErrInvalidPostings, http.StatusUnprocessableEntity, "invalid_postings"},
	{entity.ErrUnknownCurrency, http.StatusUnprocessableEntity, "unknown_currency"},
	{entity.ErrInvalidRate, http.StatusUnprocessableEntity, "invalid_rate"},
	{entity.ErrInvalidAmount, http.StatusUnprocessableEntity, "invalid_amount"},
	{entity.ErrInvalidBudget, http.StatusUnprocessableEntity, codeInvalidInput},
	{entity.ErrSecretMismatch, http.StatusConflict, "secret_mismatch"},
	{entity.ErrNotFound, http.StatusNotFound, "not_found"},
	{entity.ErrDuplicate, http.StatusConflict, "duplicate"},
	{entity.ErrInUse, http.StatusConflict, "in_use"},
	{entity.ErrArchived, http.StatusUnprocessableEntity, "archived"},
	{entity.ErrSetupRequired, http.StatusConflict, "setup_required"},
	{entity.ErrInvalidDatabaseName, http.StatusUnprocessableEntity, codeInvalidInput},
	{entity.ErrDatabaseExists, http.StatusConflict, "database_exists"},
	{entity.ErrDatabaseNotFound, http.StatusNotFound, "not_found"},
	{entity.ErrInvalidParent, http.StatusUnprocessableEntity, codeInvalidInput},
	{entity.ErrUnknownCaptureKind, http.StatusUnprocessableEntity, "unknown_capture_kind"},
	{entity.ErrInvalidSetup, http.StatusUnprocessableEntity, codeInvalidInput},
	{entity.ErrCaptureResolved, http.StatusConflict, "capture_resolved"},
	{entity.ErrInvalidState, http.StatusConflict, "invalid_state"},
	{entity.ErrPasswordMismatch, http.StatusUnauthorized, "invalid_password"},
	{entity.ErrWeakPassword, http.StatusUnprocessableEntity, "weak_password"},
	{entity.ErrBaseCurrencyLocked, http.StatusConflict, "base_currency_locked"},
	{entity.ErrSetupConflict, http.StatusConflict, "setup_conflict"},
	{entity.ErrImportConflict, http.StatusConflict, "import_conflict"},
	{entity.ErrImportChunkConflict, http.StatusConflict, "import_conflict"},
	{entity.ErrImportClosed, http.StatusConflict, "import_closed"},
	{entity.ErrImportCommitting, http.StatusConflict, "import_committing"},
	{entity.ErrInvalidImport, http.StatusUnprocessableEntity, codeInvalidInput},
	{entity.ErrExportConflict, http.StatusConflict, "export_conflict"},
	{entity.ErrExportNotReady, http.StatusConflict, "export_not_ready"},
	{entity.ErrExportFailed, http.StatusConflict, "export_failed"},
	{entity.ErrExportExpired, http.StatusGone, "gone"},
	{connections.ErrStateInvalid, http.StatusUnauthorized, "invalid_state"},
	{connections.ErrReauthRequired, http.StatusConflict, "reauth_required"},
	{connections.ErrClientMissing, http.StatusUnprocessableEntity, codeInvalidInput},
	{connections.ErrNotConnected, http.StatusNotFound, "not_found"},
	{connections.ErrSignInFailed, http.StatusUnprocessableEntity, codeInvalidInput},
	{intake.ErrNotConfigured, http.StatusConflict, "intake_disabled"},
	{intake.ErrNoWatchlist, http.StatusUnprocessableEntity, "no_watchlist"},
	{intake.ErrNothingToCapture, http.StatusUnprocessableEntity, "nothing_to_capture"},
	{notifications.ErrUnknownAction, http.StatusUnprocessableEntity, codeInvalidInput},
	{notifications.ErrInvalidSubscription, http.StatusUnprocessableEntity, codeInvalidInput},
	{notifications.ErrInvalidNotification, http.StatusUnprocessableEntity, codeInvalidInput},
	{notifications.ErrNoSubscription, http.StatusConflict, "no_subscription"},
	{notifications.ErrRateLimited, http.StatusTooManyRequests, "rate_limited"},
	{entity.ErrSnapToJSONKey, http.StatusUnprocessableEntity, "snaptojson_key_invalid"},
	{entity.ErrSnapToJSONSchema, http.StatusUnprocessableEntity, "snaptojson_schema_invalid"},
	{entity.ErrExtractionProviderUnknown, http.StatusUnprocessableEntity, "extraction_provider_unknown"},
	{entity.ErrExtractionKey, http.StatusUnprocessableEntity, "extraction_key_invalid"},
	{entity.ErrExtractionSchema, http.StatusUnprocessableEntity, "extraction_schema_invalid"},
	{entity.ErrExtractionModel, http.StatusUnprocessableEntity, "extraction_model_invalid"},
	{entity.ErrExtractionProviderInUse, http.StatusConflict, "extraction_provider_in_use"},
	{entity.ErrAssistantNotConfigured, http.StatusConflict, "assistant_not_configured"},
	{entity.ErrAssistantProvider, http.StatusUnprocessableEntity, "assistant_provider_invalid"},
	{entity.ErrAssistantInvalid, http.StatusUnprocessableEntity, codeInvalidInput},
	{entity.ErrAssistantProposalClosed, http.StatusConflict, "assistant_proposal_closed"},
}

// amendInput reads the two fields an in-place edit may carry. A day that does not parse is a 422
// and nothing is written.

const (
	entryPatchReverse   = "reverse"
	entryPatchReconcile = "reconcile"
	entryPatchCorrect   = "correct"
	entryPatchAmend     = "amend"
)

// singleAction refuses a body that asks for nothing or for two things at once: a patch is one
// decision, and a reversal that also carries a correction is how a ledger loses an entry. An edit is
// one decision however many of its fields it carries, so the payee rides with the day, the note and
// the postings.
func singleAction(w http.ResponseWriter, request entryPatchRequest, edits bool) bool {
	actions := 0

	for _, present := range []bool{request.Reverse != nil, request.Reconciled != nil, edits} {
		if present {
			actions++
		}
	}

	switch {
	case actions == 0:
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput,
			`send {"reverse": true}, {"reconciled": true} or the corrected payee_ref/occurred_on/note/postings`)

		return false
	case actions > 1:
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput,
			"reverse, reconciled and an edit are separate actions")

		return false
	case request.Reverse != nil && !*request.Reverse:
		httpx.WriteError(w, http.StatusUnprocessableEntity, "unsupported_patch",
			`only {"reverse": true} is supported today`)

		return false
	}

	return true
}

func entryPatchAction(w http.ResponseWriter, request entryPatchRequest) (string, bool) {
	edits := request.OccurredOn != "" || request.Note != nil ||
		request.PayeeRef != nil || len(request.Postings) > 0

	if !singleAction(w, request, edits) {
		return "", false
	}

	switch {
	case request.Reverse != nil:
		return entryPatchReverse, true
	case request.Reconciled != nil:
		return entryPatchReconcile, true
	case len(request.Postings) > 0:
		return entryPatchCorrect, true
	default:
		// the day, the note and the payee are the entry's own text: editing them is an `update`, and
		// the row it belongs to is the same row. Only moved postings need a reversal.
		return entryPatchAmend, true
	}
}

type reconcileRequest struct {
	Refs       []string `json:"refs"       validate:"required,min=1,max=200,dive,ref"`
	Reconciled bool     `json:"reconciled"`
}

type reconcileResponse struct {
	Updated    int  `json:"updated"`
	Reconciled bool `json:"reconciled"`
}

// @Summary     Tick a batch of entries off against the statement
// @Description One transaction for the whole batch: every entry whose state actually moved gets one journal row (`reconcile` or `unreconcile`), an entry already in the asked-for state changes nothing, a ref that belongs to a reversal pair is refused when `reconciled` is `true`, and no posting or balance is touched.
// @Tags        entries
// @Accept      json
// @Param       body body reconcileRequest true "the refs and the state to set"
// @Produce     json
// @Success     200 {object} reconcileResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "invalid_state"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/entries/reconcile [post]
func (s *Server) ReconcileEntries(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Entries.Reconcile")
	defer endSpan()

	var request reconcileRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	updated, err := s.deps.Ledger.ReconcileMany(ctx, request.Refs, request.Reconciled)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, reconcileResponse{
		Updated:    updated,
		Reconciled: request.Reconciled,
	})
}
