package handlers

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/budget"
)

const (
	dashboardMaxWindowDays = 366
	dashboardHoursPerDay   = 24
)

type topCategoryResponse struct {
	AccountRef  string `json:"account_ref"  pattern:"^[0-9a-f]{32}$"`
	AccountName string `json:"account_name"`
	AmountMinor string `json:"amount_minor" pattern:"^[+-]?[0-9]+$"`
}

type dashboardQuery struct {
	From string `query:"from" validate:"required,datestr"`
	To   string `query:"to"   validate:"required,datestr"`
}

func dashboardWindow(query dashboardQuery) (time.Time, time.Time, error) {
	from, err := validating.Day(query.From, "from")
	if err != nil {
		return time.Time{}, time.Time{}, err
	}

	to, err := validating.Day(query.To, "to")
	if err != nil {
		return time.Time{}, time.Time{}, err
	}

	if to.Before(from) {
		return time.Time{}, time.Time{}, errors.New("from must not be after to")
	}

	if days := int(to.Sub(from).Hours()/dashboardHoursPerDay) + 1; days > dashboardMaxWindowDays {
		return time.Time{}, time.Time{}, fmt.Errorf("window must not exceed %d days", dashboardMaxWindowDays)
	}

	return from, to, nil
}

type dashboardResponse struct {
	From              string               `format:"date"                        json:"from"`
	To                string               `format:"date"                        json:"to"`
	BaseCurrency      string               `json:"base_currency"                 maxLength:"3"            minLength:"3"`
	Month             string               `json:"month"`
	SpendMinor        string               `json:"spend_minor"                   pattern:"^[+-]?[0-9]+$"`
	IncomeMinor       string               `json:"income_minor"                  pattern:"^[+-]?[0-9]+$"`
	NetMinor          string               `json:"net_minor"                     pattern:"^[+-]?[0-9]+$"`
	Months            []monthTotalResponse `json:"months"`
	PendingCaptures   int                  `json:"pending_captures"`
	TopCategory       *topCategoryResponse `json:"top_category,omitempty"`
	BudgetRef         string               `json:"budget_ref,omitempty"          pattern:"^[0-9a-f]{32}$"`
	BudgetAccountRef  string               `json:"budget_account_ref,omitempty"  pattern:"^[0-9a-f]{32}$"`
	BudgetAccountName string               `json:"budget_account_name,omitempty"`
	BudgetLeftMinor   string               `json:"budget_left_minor,omitempty"   pattern:"^[+-]?[0-9]+$"`
	BudgetPct         *int64               `json:"budget_pct,omitempty"`
}

func monthTotals(months []entity.MonthTotal) []monthTotalResponse {
	out := make([]monthTotalResponse, 0, len(months))
	for _, month := range months {
		out = append(out, monthTotalResponse{
			Month:       month.Month,
			SpendMinor:  strconv.FormatInt(month.SpendMinor, 10),
			IncomeMinor: strconv.FormatInt(month.IncomeMinor, 10),
			NetMinor:    strconv.FormatInt(month.NetMinor, 10),
		})
	}

	return out
}

func tightestBudget(budgets []budget.Summary) *budget.Summary {
	if len(budgets) == 0 {
		return nil
	}

	best := budgets[0]

	for _, candidate := range budgets[1:] {
		if candidate.Pct > best.Pct ||
			(candidate.Pct == best.Pct && candidate.AccountName < best.AccountName) {
			best = candidate
		}
	}

	return &best
}

func topCategory(categories []entity.CategoryTotal) *topCategoryResponse {
	if len(categories) == 0 {
		return nil
	}

	return &topCategoryResponse{
		AccountRef:  categories[0].AccountRef,
		AccountName: categories[0].AccountName,
		AmountMinor: strconv.FormatInt(categories[0].AmountMinor, 10),
	}
}

// @Summary     The landing tiles in one response
// @Description One round trip for the screen: the window totals, the month series, the pending capture count, the biggest category and the tightest budget in the month of `to` when one exists (`budget_ref`, `budget_account_ref`, `budget_account_name`, `budget_left_minor`, `budget_pct`).
// @Tags        dashboard
// @Produce     json
// @Param       from query string true "window start"
// @Param       to query string true "window end"
// @Success     200 {object} dashboardResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/dashboard [get]
func (s *Server) GetDashboard(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Dashboard.Get")
	defer endSpan()

	query, ok := bindQueryOrFail[dashboardQuery](w, r)
	if !ok {
		return
	}

	from, to, err := dashboardWindow(query)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_request", err.Error())

		return
	}

	settings, err := s.deps.Settings.Load(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	filter := entity.AnalyticsFilter{From: from, To: to}

	months, err := s.deps.Analytics.MonthlyTotals(ctx, filter)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out := dashboardResponse{
		From:         from.Format(constant.DateLayout),
		To:           to.Format(constant.DateLayout),
		BaseCurrency: settings.BaseCurrency,
		SpendMinor:   "0",
		IncomeMinor:  "0",
		NetMinor:     "0",
		Months:       monthTotals(months),
	}
	fillDashboardMonths(&out, months, to)

	pending, err := s.deps.Analytics.CaptureCount(ctx, from, to, constant.CaptureStatusPending)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out.PendingCaptures = pending

	categories, err := s.deps.Analytics.CategoryTotals(ctx, filter, constant.AccountKindExpense)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out.TopCategory = topCategory(categories)

	if budgetErr := s.attachBudget(ctx, &out, to); budgetErr != nil {
		s.writeClassified(ctx, w, budgetErr)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, out)
}

func fillDashboardMonths(out *dashboardResponse, months []entity.MonthTotal, to time.Time) {
	if len(months) == 0 {
		out.Month = to.Format(constant.DateLayout)[:7]

		return
	}

	latest := months[len(months)-1]
	out.Month = latest.Month
	out.SpendMinor = strconv.FormatInt(latest.SpendMinor, 10)
	out.IncomeMinor = strconv.FormatInt(latest.IncomeMinor, 10)
	out.NetMinor = strconv.FormatInt(latest.NetMinor, 10)
}

func (s *Server) attachBudget(
	ctx context.Context,
	out *dashboardResponse,
	to time.Time,
) error {
	budgets, err := s.deps.Budgets.List(
		ctx, time.Date(to.Year(), to.Month(), 1, 0, 0, 0, 0, time.UTC), false,
	)
	if err != nil {
		return err
	}

	watch := tightestBudget(budgets)
	if watch == nil {
		return nil
	}

	pct := watch.Pct
	out.BudgetRef = watch.Ref
	out.BudgetAccountRef = watch.AccountRef
	out.BudgetAccountName = watch.AccountName
	out.BudgetLeftMinor = strconv.FormatInt(watch.LeftMinor, 10)
	out.BudgetPct = &pct

	return nil
}
