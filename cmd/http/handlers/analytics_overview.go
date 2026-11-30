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

// @Summary     The whole brief in one read
// @Description Twelve months in one round trip: the month series, the category roots and payees on both sides of the ledger, the money accounts and two stats. Every part is also readable route by route; this is the one call the screen makes.
// @Tags        analytics
// @Produce     json
// @Param       from query string false "window start, RFC3339 or date"
// @Param       to query string false "window end"
// @Success     200 {object} analyticsOverviewResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/analytics/overview [get]
func (s *Server) OverviewAnalytics(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Analytics.Overview")
	defer endSpan()

	var query analyticsRangeQuery
	if err := bindQuery(r, &query); err != nil {
		writeInvalid(w, err)

		return
	}

	from, to, err := analyticsWindow(query, s.location)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	out, err := s.overviewOf(ctx, from, to)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, out)
}

// overviewOf loads every block; the handler above owns the request, this owns the reads.
func (s *Server) overviewOf(
	ctx context.Context,
	from, to time.Time,
) (analyticsOverviewResponse, error) {
	var blocks overviewBlocks

	var err error

	if blocks.months, err = s.deps.Analytics.MonthlyTotals(ctx, from, to); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.roots, err = s.deps.Analytics.CategoryTotalsByRoot(
		ctx, from, to, constant.AccountKindExpense,
	); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.incomeRoots, err = s.deps.Analytics.CategoryTotalsByRoot(
		ctx, from, to, constant.AccountKindIncome,
	); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.payees, err = s.deps.Analytics.PayeeTotals(
		ctx, from, to, constant.AccountKindExpense,
	); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.incomePayees, err = s.deps.Analytics.PayeeTotals(
		ctx, from, to, constant.AccountKindIncome,
	); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.flows, err = s.deps.Analytics.AccountFlows(ctx, from, to); err != nil {
		return analyticsOverviewResponse{}, err
	}

	if blocks.stats, err = s.deps.Analytics.LedgerStats(ctx, from, to); err != nil {
		return analyticsOverviewResponse{}, err
	}

	return newOverviewResponse(from, to, blocks), nil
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
