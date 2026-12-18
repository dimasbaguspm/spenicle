package handlers

import (
	"context"
	"net/http"
	"strconv"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type analyticsComparisonResponse struct {
	From        string `format:"date"       json:"from"`
	To          string `format:"date"       json:"to"`
	SpendMinor  string `json:"spend_minor"  pattern:"^[+-]?[0-9]+$"`
	IncomeMinor string `json:"income_minor" pattern:"^[+-]?[0-9]+$"`
	NetMinor    string `json:"net_minor"    pattern:"^[+-]?[0-9]+$"`
	Entries     int    `json:"entries"`
}

// @Summary     The whole brief in one read
// @Description Twelve months in one round trip: the month series, the category roots and payees on both sides of the ledger, the money accounts and two stats. Every part is also readable route by route; this is the one call the screen makes. Filters apply at entry level; compare=previous adds the prior window's summary.
// @Tags        analytics
// @Produce     json
// @Param       from query string false "window start, RFC3339 or date"
// @Param       to query string false "window end"
// @Param       account_ref query string false "account refs, comma-separated"
// @Param       category_ref query string false "category refs, comma-separated"
// @Param       payee_ref query string false "payee refs, comma-separated"
// @Param       source query string false "entry sources, comma-separated"
// @Param       compare query string false "previous to add the prior window summary"
// @Success     200 {object} analyticsOverviewResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/analytics/overview [get]
func (s *Server) OverviewAnalytics(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Analytics.Overview")
	defer endSpan()

	query, ok := bindQueryOrFail[analyticsFilterQuery](w, r)
	if !ok {
		return
	}

	filter, from, to, err := analyticsFilterOf(query, s.location)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	out, err := s.overviewOf(ctx, filter, from, to)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if query.Compare == analyticsComparePrevious {
		previous, previousErr := s.overviewComparison(ctx, filter, from, to)
		if previousErr != nil {
			s.writeClassified(ctx, w, previousErr)

			return
		}

		out.Previous = &previous
	}

	httpx.WriteJSON(w, http.StatusOK, out)
}

// overviewOf loads every block; the handler above owns the request, this owns the reads.
func (s *Server) overviewOf(
	ctx context.Context,
	filter entity.AnalyticsFilter,
	from, to time.Time,
) (analyticsOverviewResponse, error) {
	var blocks overviewBlocks

	var err error

	if blocks.months, err = s.deps.Analytics.MonthlyTotals(ctx, filter); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.roots, err = s.deps.Analytics.CategoryTotalsByRoot(
		ctx, filter, constant.AccountKindExpense,
	); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.incomeRoots, err = s.deps.Analytics.CategoryTotalsByRoot(
		ctx, filter, constant.AccountKindIncome,
	); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.payees, err = s.deps.Analytics.PayeeTotals(
		ctx, filter, constant.AccountKindExpense,
	); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.incomePayees, err = s.deps.Analytics.PayeeTotals(
		ctx, filter, constant.AccountKindIncome,
	); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.flows, err = s.deps.Analytics.AccountFlows(ctx, filter); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.stats, err = s.deps.Analytics.LedgerStats(ctx, filter); err != nil {
		return analyticsOverviewResponse{}, err
	}

	return newOverviewResponse(from, to, blocks), nil
}

func (s *Server) overviewComparison(
	ctx context.Context,
	filter entity.AnalyticsFilter,
	from, to time.Time,
) (analyticsComparisonResponse, error) {
	previousFrom, previousTo := analyticsPreviousWindow(from, to)
	previous := filter.InWindow(previousFrom, previousTo)

	months, err := s.deps.Analytics.MonthlyTotals(ctx, previous)
	if err != nil {
		return analyticsComparisonResponse{}, err
	}

	stats, err := s.deps.Analytics.LedgerStats(ctx, previous)
	if err != nil {
		return analyticsComparisonResponse{}, err
	}

	var spend, income int64
	for _, month := range months {
		spend += month.SpendMinor
		income += month.IncomeMinor
	}

	return analyticsComparisonResponse{
		From:        previousFrom.Format(constant.DateLayout),
		To:          previousTo.Format(constant.DateLayout),
		SpendMinor:  strconv.FormatInt(spend, 10),
		IncomeMinor: strconv.FormatInt(income, 10),
		NetMinor:    strconv.FormatInt(income-spend, 10),
		Entries:     stats.Entries,
	}, nil
}

func newOverviewResponse(
	from, to time.Time,
	blocks overviewBlocks,
) analyticsOverviewResponse {
	out := analyticsOverviewResponse{
		From:             from.Format(constant.DateLayout),
		To:               to.Format(constant.DateLayout),
		Months:           make([]monthTotalResponse, 0, len(blocks.months)),
		Categories:       make([]categoryTotalResponse, 0, len(blocks.roots)),
		Payees:           make([]payeeTotalResponse, 0, len(blocks.payees)),
		Accounts:         make([]accountFlowResponse, 0, len(blocks.flows)),
		IncomeCategories: make([]categoryTotalResponse, 0, len(blocks.incomeRoots)),
		IncomePayees:     make([]payeeTotalResponse, 0, len(blocks.incomePayees)),
		Stats:            analyticsStatsResponse{Entries: blocks.stats.Entries},
	}

	if blocks.stats.BusiestOn != "" {
		out.Stats.BusiestOn = blocks.stats.BusiestOn
		out.Stats.BusiestSpendMinor = strconv.FormatInt(blocks.stats.BusiestSpend, 10)
	}

	for _, total := range blocks.months {
		out.Months = append(out.Months, monthTotalResponse{
			Month:       total.Month,
			SpendMinor:  strconv.FormatInt(total.SpendMinor, 10),
			IncomeMinor: strconv.FormatInt(total.IncomeMinor, 10),
			NetMinor:    strconv.FormatInt(total.NetMinor, 10),
		})
	}

	out.Categories = categoryRows(blocks.roots, 1)
	out.IncomeCategories = categoryRows(blocks.incomeRoots, -1)
	out.Payees = payeeRows(blocks.payees, 1)
	out.IncomePayees = payeeRows(blocks.incomePayees, -1)

	for _, flow := range blocks.flows {
		out.Accounts = append(out.Accounts, accountFlowResponse{
			AccountRef:   flow.AccountRef,
			AccountName:  flow.AccountName,
			Kind:         flow.Kind,
			InflowMinor:  strconv.FormatInt(flow.InflowMinor, 10),
			OutflowMinor: strconv.FormatInt(flow.OutflowMinor, 10),
			NetMinor:     strconv.FormatInt(flow.NetMinor, 10),
		})
	}

	return out
}

// categoryRows spells a category total for the wire. The sign says which side of the ledger it is
// on: spend keeps the debit sign the store returns, income is negated into the magnitude a person
// means when they say they were paid.
func categoryRows(totals []entity.CategoryTotal, sign int64) []categoryTotalResponse {
	rows := make([]categoryTotalResponse, 0, len(totals))

	for _, total := range totals {
		rows = append(rows, categoryTotalResponse{
			AccountRef:      total.AccountRef,
			AccountName:     total.AccountName,
			AmountMinor:     strconv.FormatInt(sign*total.AmountMinor, 10),
			FirstOccurredOn: total.FirstOccurredOn,
			LastOccurredOn:  total.LastOccurredOn,
		})
	}

	return rows
}

func payeeRows(totals []entity.PayeeTotal, sign int64) []payeeTotalResponse {
	rows := make([]payeeTotalResponse, 0, len(totals))

	for _, total := range totals {
		rows = append(rows, payeeTotalResponse{
			PayeeRef:    total.PayeeRef,
			PayeeName:   total.PayeeName,
			AmountMinor: strconv.FormatInt(sign*total.AmountMinor, 10),
		})
	}

	return rows
}
