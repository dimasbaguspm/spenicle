package handlers

import (
	"net/http"
	"strconv"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/list"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/module/budget"
)

type budgetCreateRequest struct {
	AccountRef  string `json:"account_ref"         pattern:"^[0-9a-f]{32}$"     validate:"required,ref"`
	AmountMinor string `json:"amount_minor"        validate:"required,money"`
	StartsOn    string `json:"starts_on,omitempty" validate:"omitempty,datestr"`
}

type budgetPatchRequest struct {
	AmountMinor *string `json:"amount_minor,omitempty" validate:"omitempty,money"`
	Archived    *bool   `json:"archived,omitempty"`
}

type budgetListQuery struct {
	Month           string `query:"month"            validate:"omitempty,max=7"`
	IncludeArchived string `query:"include_archived" validate:"omitempty,oneof=true false"`
}

type budgetDetailQuery struct {
	Months int64 `query:"months" validate:"omitempty,gte=0,lte=60"`
}

type budgetResponse struct {
	Ref              string `json:"ref"               pattern:"^[0-9a-f]{32}$"`
	AccountRef       string `json:"account_ref"       pattern:"^[0-9a-f]{32}$"`
	AccountName      string `json:"account_name"`
	CategoryArchived bool   `json:"category_archived"`
	BudgetedMinor    string `json:"budgeted_minor"    pattern:"^[+-]?[0-9]+$"`
	Currency         string `json:"currency"          maxLength:"3"            minLength:"3"`
	StartsOn         string `format:"date"            json:"starts_on"`
	Archived         bool   `json:"archived"`
	CreatedAt        string `format:"date-time"       json:"created_at"`
	PeriodFrom       string `format:"date"            json:"period_from"`
	PeriodTo         string `format:"date"            json:"period_to"`
	SpentMinor       string `json:"spent_minor"       pattern:"^[+-]?[0-9]+$"`
	LeftMinor        string `json:"left_minor"        pattern:"^[+-]?[0-9]+$"`
	Pct              int64  `json:"pct"`
}

type budgetMonthResponse struct {
	PeriodFrom    string `format:"date"         json:"period_from"`
	PeriodTo      string `format:"date"         json:"period_to"`
	BudgetedMinor string `json:"budgeted_minor" pattern:"^[+-]?[0-9]+$"`
	SpentMinor    string `json:"spent_minor"    pattern:"^[+-]?[0-9]+$"`
	LeftMinor     string `json:"left_minor"     pattern:"^[+-]?[0-9]+$"`
	Pct           int64  `json:"pct"`
}

type budgetDetailResponse struct {
	Budget  budgetResponse        `json:"budget"`
	History []budgetMonthResponse `json:"history"`
}

// @Summary     Every monthly budget and how much is left in the chosen month
// @Description The month defaults to the current calendar month in the database timezone. Spent is derived from postings on every read; a category nets to zero when it has no spending. Archived budgets are omitted unless `include_archived=true`.
// @Tags        budgets
// @Produce     json
// @Param       month query string false "calendar month, YYYY-MM"
// @Param       include_archived query string false "true to include archived budgets"
// @Success     200 {object} object{month=string,budgets=[]budgetResponse,meta=list.Meta}
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/budgets [get]
func (s *Server) ListBudgets(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Budget.List")
	defer endSpan()

	query, ok := bindQueryOrFail[budgetListQuery](w, r)
	if !ok {
		return
	}

	month, monthLabel, err := budgetMonth(query.Month, s.location)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	writeList(
		ctx, w, s, "budgets", list.MaxLimit,
		func() ([]budget.Summary, error) {
			return s.deps.Budgets.List(ctx, month, query.IncludeArchived == "true")
		},
		func(row budget.Summary) string { return row.Ref },
		toBudgetResponse,
		map[string]any{"month": monthLabel},
	)
}

// @Summary     One budget with its month-by-month history
// @Description Answers the budget in the current month and up to 60 trailing monthly windows; months before the budget started are omitted. Archived budgets remain readable here.
// @Tags        budgets
// @Produce     json
// @Param       ref path string true "budget ref"
// @Param       months query int false "history months, default 12, max 60"
// @Success     200 {object} budgetDetailResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/budgets/{ref} [get]
func (s *Server) GetBudget(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Budget.Get")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	query, ok := bindQueryOrFail[budgetDetailQuery](w, r)
	if !ok {
		return
	}

	detail, err := s.deps.Budgets.Detail(ctx, path.Ref, int(query.Months))
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	history := make([]budgetMonthResponse, 0, len(detail.History))
	for _, month := range detail.History {
		history = append(history, budgetMonthResponse{
			PeriodFrom:    month.PeriodFrom.Format(constant.DateLayout),
			PeriodTo:      month.PeriodTo.Format(constant.DateLayout),
			BudgetedMinor: strconv.FormatInt(month.BudgetedMinor, 10),
			SpentMinor:    strconv.FormatInt(month.SpentMinor, 10),
			LeftMinor:     strconv.FormatInt(month.LeftMinor, 10),
			Pct:           month.Pct,
		})
	}

	httpx.WriteJSON(w, http.StatusOK, budgetDetailResponse{
		Budget:  toBudgetResponse(detail.Summary),
		History: history,
	})
}

// @Summary     Create a monthly budget for an expense category
// @Description One live budget per category; a second live budget for the same category answers `409 duplicate`. The category must be an expense category other than `Unsorted`. `starts_on` defaults to the first day of the current month and may be an earlier month's first day. The response describes the current month.
// @Tags        budgets
// @Accept      json
// @Param       body body budgetCreateRequest true "the request body"
// @Produce     json
// @Success     201 {object} budgetResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "duplicate"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/budgets [post]
func (s *Server) CreateBudget(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Budget.Create")
	defer endSpan()

	var request budgetCreateRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	amount, err := validating.Money(request.AmountMinor, "amount_minor")
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	startsOn, err := budgetStartsOn(request.StartsOn)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	created, err := s.deps.Budgets.Create(ctx, budget.CreateInput{
		AccountRef:  request.AccountRef,
		AmountMinor: amount,
		StartsOn:    startsOn,
	})
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusCreated, toBudgetResponse(created))
}

// @Summary     Change a budget amount or archive it
// @Description Send either `amount_minor` or `archived`, not both. A new amount archives the live version and writes a new one starting at the current month, so completed months keep the old amount; the response carries the new ref. Archiving keeps the row and its history readable.
// @Tags        budgets
// @Accept      json
// @Param       ref path string true "budget ref"
// @Param       body body budgetPatchRequest true "the request body"
// @Produce     json
// @Success     200 {object} budgetResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "invalid_state"
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/budgets/{ref} [patch]
func (s *Server) PatchBudget(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Budget.Patch")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	var request budgetPatchRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	input := budget.PatchInput{Archived: request.Archived}

	if request.AmountMinor != nil {
		amount, err := validating.Money(*request.AmountMinor, "amount_minor")
		if err != nil {
			httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

			return
		}

		input.AmountMinor = &amount
	}

	updated, err := s.deps.Budgets.Patch(ctx, path.Ref, input)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toBudgetResponse(updated))
}

func budgetMonth(raw string, loc *time.Location) (time.Time, string, error) {
	if raw == "" {
		now := time.Now().In(loc)

		return time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC),
			now.Format(constant.MonthLayout), nil
	}

	from, _, err := validating.Month(raw, "month")
	if err != nil {
		return time.Time{}, "", err
	}

	return from, from.Format(constant.MonthLayout), nil
}

func budgetStartsOn(raw string) (time.Time, error) {
	if raw == "" {
		return time.Time{}, nil
	}

	return validating.Day(raw, "starts_on")
}

func toBudgetResponse(row budget.Summary) budgetResponse {
	return budgetResponse{
		Ref:              row.Ref,
		AccountRef:       row.AccountRef,
		AccountName:      row.AccountName,
		CategoryArchived: row.CategoryArchived,
		BudgetedMinor:    strconv.FormatInt(row.BudgetedMinor, 10),
		Currency:         row.Currency,
		StartsOn:         row.StartsOn.Format(constant.DateLayout),
		Archived:         row.Archived,
		CreatedAt:        row.CreatedAt.Format(constant.TimestampLayout),
		PeriodFrom:       row.PeriodFrom.Format(constant.DateLayout),
		PeriodTo:         row.PeriodTo.Format(constant.DateLayout),
		SpentMinor:       strconv.FormatInt(row.SpentMinor, 10),
		LeftMinor:        strconv.FormatInt(row.LeftMinor, 10),
		Pct:              row.Pct,
	}
}
