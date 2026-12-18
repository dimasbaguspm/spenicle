package handlers

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/list"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const (
	analyticsWindowMonths    = 12
	analyticsComparePrevious = "previous"
)

type analyticsRangeQuery struct {
	From string `query:"from" validate:"omitempty,momentstr"`
	To   string `query:"to"   validate:"omitempty,momentstr"`
}

type analyticsFilterQuery struct {
	analyticsRangeQuery

	AccountRefs  string `query:"account_ref"  validate:"omitempty,reflist"`
	CategoryRefs string `query:"category_ref" validate:"omitempty,reflist"`
	PayeeRefs    string `query:"payee_ref"    validate:"omitempty,reflist"`
	Sources      string `query:"source"       validate:"omitempty,sourcelist"`
	Compare      string `query:"compare"      validate:"omitempty,oneof=previous"`
}

func analyticsFilterOf(
	query analyticsFilterQuery,
	loc *time.Location,
) (entity.AnalyticsFilter, time.Time, time.Time, error) {
	from, to, err := analyticsWindow(query.analyticsRangeQuery, loc)
	if err != nil {
		return entity.AnalyticsFilter{}, time.Time{}, time.Time{}, err
	}

	return entity.AnalyticsFilter{
		From:         from,
		To:           to,
		AccountRefs:  list.Split(query.AccountRefs),
		CategoryRefs: list.Split(query.CategoryRefs),
		PayeeRefs:    list.Split(query.PayeeRefs),
		Sources:      list.Split(query.Sources),
	}, from, to, nil
}

func analyticsPreviousWindow(from, to time.Time) (time.Time, time.Time) {
	days := 0
	for cursor := from; !cursor.After(to); cursor = cursor.AddDate(0, 0, 1) {
		days++
	}

	previousTo := from.AddDate(0, 0, -1)
	if days <= 0 {
		return previousTo, previousTo
	}

	return previousTo.AddDate(0, 0, -(days - 1)), previousTo
}

type monthTotalResponse struct {
	Month       string `json:"month"`
	SpendMinor  string `json:"spend_minor"  pattern:"^[+-]?[0-9]+$"`
	IncomeMinor string `json:"income_minor" pattern:"^[+-]?[0-9]+$"`
	NetMinor    string `json:"net_minor"    pattern:"^[+-]?[0-9]+$"`
}

type monthlyAnalyticsResponse struct {
	From   string               `format:"date" json:"from"`
	To     string               `format:"date" json:"to"`
	Months []monthTotalResponse `json:"months"`
}

// @Summary     Spend and income per calendar month
// @Description Every month in the window is present, including the empty ones. Money is minor units as strings. Filters apply at entry level: OR within a dimension, AND across dimensions.
// @Tags        analytics
// @Produce     json
// @Param       from query string false "window start, RFC3339 or date"
// @Param       to query string false "window end"
// @Param       account_ref query string false "account refs, comma-separated"
// @Param       category_ref query string false "category refs, comma-separated"
// @Param       payee_ref query string false "payee refs, comma-separated"
// @Param       source query string false "entry sources, comma-separated"
// @Success     200 {object} monthlyAnalyticsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/analytics/months [get]
func (s *Server) MonthlyAnalytics(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Analytics.Months")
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

	totals, err := s.deps.Analytics.MonthlyTotals(ctx, filter)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out := monthlyAnalyticsResponse{
		From:   from.Format(constant.DateLayout),
		To:     to.Format(constant.DateLayout),
		Months: make([]monthTotalResponse, 0, len(totals)),
	}

	for _, total := range totals {
		out.Months = append(out.Months, monthTotalResponse{
			Month:       total.Month,
			SpendMinor:  strconv.FormatInt(total.SpendMinor, 10),
			IncomeMinor: strconv.FormatInt(total.IncomeMinor, 10),
			NetMinor:    strconv.FormatInt(total.NetMinor, 10),
		})
	}

	httpx.WriteJSON(w, http.StatusOK, out)
}

func analyticsWindow(query analyticsRangeQuery, loc *time.Location) (time.Time, time.Time, error) {
	now := time.Now().In(loc)

	to := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, loc)

	if query.To != "" {
		parsed, err := validating.MomentEnd(query.To, "to", loc)
		if err != nil {
			return time.Time{}, time.Time{}, err
		}

		to = parsed
	}

	from := time.Date(to.Year(), to.Month()-(analyticsWindowMonths-1), 1, 0, 0, 0, 0, loc)

	if query.From != "" {
		parsed, err := validating.Moment(query.From, "from", loc)
		if err != nil {
			return time.Time{}, time.Time{}, err
		}

		from = parsed
	}

	if from.After(to) {
		return time.Time{}, time.Time{}, errors.New("from must not be after to")
	}

	return from, to, nil
}

type categoryAnalyticsQuery struct {
	analyticsFilterQuery

	Kind   string `query:"kind"   validate:"omitempty,oneof=expense income"`
	Rollup string `query:"rollup" validate:"omitempty,oneof=parent"`
	Bucket string `query:"bucket" validate:"omitempty,oneof=month"`
}

type categoryTotalResponse struct {
	AccountRef      string `json:"account_ref"  pattern:"^[0-9a-f]{32}$"`
	AccountName     string `json:"account_name"`
	AmountMinor     string `json:"amount_minor" pattern:"^[+-]?[0-9]+$"`
	FirstOccurredOn string `format:"date"       json:"first_occurred_on,omitempty"`
	LastOccurredOn  string `format:"date"       json:"last_occurred_on,omitempty"`
}

type categoryAnalyticsResponse struct {
	From               string                  `format:"date"                        json:"from"`
	To                 string                  `format:"date"                        json:"to"`
	Kind               string                  `json:"kind"`
	Categories         []categoryTotalResponse `json:"categories"`
	PreviousCategories []categoryTotalResponse `json:"previous_categories,omitempty"`
}

type categoryMonthResponse struct {
	Month      string `json:"month"`
	SpendMinor string `json:"spend_minor" pattern:"^[+-]?[0-9]+$"`
}

type categoryMonthsResponse struct {
	AccountRef  string                  `json:"account_ref"  pattern:"^[0-9a-f]{32}$"`
	AccountName string                  `json:"account_name"`
	Months      []categoryMonthResponse `json:"months"`
}

type bucketedCategoryAnalyticsResponse struct {
	From       string                   `format:"date"     json:"from"`
	To         string                   `format:"date"     json:"to"`
	Kind       string                   `json:"kind"`
	Bucket     string                   `json:"bucket"`
	Categories []categoryMonthsResponse `json:"categories"`
}

// @Summary     Spend per category for a range
// @Description `rollup=parent` rolls a child category into its parent. `bucket=month` answers `bucketedCategoryAnalyticsResponse` instead, one series per category. `compare=previous` adds the same totals for the window before.
// @Tags        analytics
// @Produce     json
// @Param       from query string false "window start"
// @Param       to query string false "window end"
// @Param       account_ref query string false "account refs, comma-separated"
// @Param       category_ref query string false "category refs, comma-separated"
// @Param       payee_ref query string false "payee refs, comma-separated"
// @Param       source query string false "entry sources, comma-separated"
// @Param       kind query string false "expense or income"
// @Param       rollup query string false "parent to roll children up"
// @Param       bucket query string false "month for a per-month series"
// @Param       compare query string false "previous to add the prior window"
// @Success     200 {object} categoryAnalyticsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/analytics/categories [get]
func (s *Server) CategoryAnalytics(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Analytics.Categories")
	defer endSpan()

	query, ok := bindQueryOrFail[categoryAnalyticsQuery](w, r)
	if !ok {
		return
	}

	filter, from, to, err := analyticsFilterOf(query.analyticsFilterQuery, s.location)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	kind := query.Kind
	if kind == "" {
		kind = "expense"
	}

	if query.Bucket != "" && query.Rollup != "" {
		writeBucketRollup(w)

		return
	}

	if query.Bucket == "month" {
		s.writeCategoryMonths(ctx, w, filter, from, to, kind)

		return
	}

	categories := s.deps.Analytics.CategoryTotals
	if query.Rollup == "parent" {
		categories = s.deps.Analytics.CategoryTotalsByRoot
	}

	totals, err := categories(ctx, filter, kind)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out := categoryAnalyticsResponse{
		From:       from.Format(constant.DateLayout),
		To:         to.Format(constant.DateLayout),
		Kind:       kind,
		Categories: categoryTotalRows(totals),
	}

	if query.Compare == analyticsComparePrevious {
		previousFrom, previousTo := analyticsPreviousWindow(from, to)
		previous := filter.InWindow(previousFrom, previousTo)

		previousTotals, previousErr := categories(ctx, previous, kind)
		if previousErr != nil {
			s.writeClassified(ctx, w, previousErr)

			return
		}

		out.PreviousCategories = categoryTotalRows(previousTotals)
	}

	httpx.WriteJSON(w, http.StatusOK, out)
}

func categoryTotalRows(totals []entity.CategoryTotal) []categoryTotalResponse {
	rows := make([]categoryTotalResponse, 0, len(totals))
	for _, total := range totals {
		rows = append(rows, categoryTotalResponse{
			AccountRef:      total.AccountRef,
			AccountName:     total.AccountName,
			AmountMinor:     strconv.FormatInt(total.AmountMinor, 10),
			FirstOccurredOn: total.FirstOccurredOn,
			LastOccurredOn:  total.LastOccurredOn,
		})
	}

	return rows
}

func (s *Server) writeCategoryMonths(
	ctx context.Context,
	w http.ResponseWriter,
	filter entity.AnalyticsFilter,
	from, to time.Time,
	kind string,
) {
	totals, err := s.deps.Analytics.CategoryTotalsByMonth(ctx, filter, kind)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out := bucketedCategoryAnalyticsResponse{
		From:       from.Format(constant.DateLayout),
		To:         to.Format(constant.DateLayout),
		Kind:       kind,
		Bucket:     "month",
		Categories: make([]categoryMonthsResponse, 0, len(totals)),
	}

	for _, total := range totals {
		months := make([]categoryMonthResponse, 0, len(total.Months))

		for _, month := range total.Months {
			months = append(months, categoryMonthResponse{
				Month:      month.Month,
				SpendMinor: strconv.FormatInt(month.AmountMinor, 10),
			})
		}

		out.Categories = append(out.Categories, categoryMonthsResponse{
			AccountRef:  total.AccountRef,
			AccountName: total.AccountName,
			Months:      months,
		})
	}

	httpx.WriteJSON(w, http.StatusOK, out)
}

func writeBucketRollup(w http.ResponseWriter) {
	httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_request",
		"bucket and rollup cannot be combined: send bucket=month or rollup=parent, not both")
}

type payeeTotalResponse struct {
	PayeeRef    string `json:"payee_ref,omitempty"  pattern:"^[0-9a-f]{32}$"`
	PayeeName   string `json:"payee_name,omitempty"`
	AmountMinor string `json:"amount_minor"         pattern:"^[+-]?[0-9]+$"`
}

type accountFlowResponse struct {
	AccountRef           string `json:"account_ref"                      pattern:"^[0-9a-f]{32}$"`
	AccountName          string `json:"account_name"`
	Kind                 string `json:"kind"`
	InflowMinor          string `json:"inflow_minor"                     pattern:"^[+-]?[0-9]+$"`
	OutflowMinor         string `json:"outflow_minor"                    pattern:"^[+-]?[0-9]+$"`
	NetMinor             string `json:"net_minor"                        pattern:"^[+-]?[0-9]+$"`
	PreviousInflowMinor  string `json:"previous_inflow_minor,omitempty"  pattern:"^[+-]?[0-9]+$"`
	PreviousOutflowMinor string `json:"previous_outflow_minor,omitempty" pattern:"^[+-]?[0-9]+$"`
	PreviousNetMinor     string `json:"previous_net_minor,omitempty"     pattern:"^[+-]?[0-9]+$"`
}

type analyticsStatsResponse struct {
	Entries           int    `json:"entries"`
	BusiestOn         string `format:"date"                        json:"busiest_on,omitempty"`
	BusiestSpendMinor string `json:"busiest_spend_minor,omitempty" pattern:"^[+-]?[0-9]+$"`
}

type analyticsOverviewResponse struct {
	From       string                  `format:"date"     json:"from"`
	To         string                  `format:"date"     json:"to"`
	Months     []monthTotalResponse    `json:"months"`
	Categories []categoryTotalResponse `json:"categories"`
	Payees     []payeeTotalResponse    `json:"payees"`
	Accounts   []accountFlowResponse   `json:"accounts"`
	Stats      analyticsStatsResponse  `json:"stats"`

	IncomeCategories []categoryTotalResponse      `json:"income_categories"`
	IncomePayees     []payeeTotalResponse         `json:"income_payees"`
	Previous         *analyticsComparisonResponse `json:"previous,omitempty"`
}

// overviewBlocks is what the five reads hand the builder: one per question, no request in sight.
type overviewBlocks struct {
	months       []entity.MonthTotal
	roots        []entity.CategoryTotal
	payees       []entity.PayeeTotal
	flows        []entity.AccountFlow
	stats        entity.LedgerStats
	incomeRoots  []entity.CategoryTotal
	incomePayees []entity.PayeeTotal
}

type focusQuery struct {
	Ref  string `query:"ref"  validate:"required,ref"`
	From string `query:"from" validate:"omitempty,momentstr"`
	To   string `query:"to"   validate:"omitempty,momentstr"`
}

type focusResponse struct {
	Ref         string               `json:"ref"          pattern:"^[0-9a-f]{32}$"`
	Months      []monthTotalResponse `json:"months"`
	SpendMinor  string               `json:"spend_minor"  pattern:"^[+-]?[0-9]+$"`
	IncomeMinor string               `json:"income_minor" pattern:"^[+-]?[0-9]+$"`
	NetMinor    string               `json:"net_minor"    pattern:"^[+-]?[0-9]+$"`
}

// @Summary     One payee or one account, month by month
// @Description The months a single payee or account moved money in, which is what a detail page compares against its own past. Every entry the ref touches is read: the postings on that account, or the category side of the entries paid to that payee.
// @Tags        analytics
// @Produce     json
// @Param       ref  query string true  "a payee or account ref"
// @Param       from query string false "window start, RFC3339 or date"
// @Param       to   query string false "window end"
// @Success     200 {object} focusResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/analytics/focus [get]
func (s *Server) FocusAnalytics(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Analytics.Focus")
	defer endSpan()

	query, ok := bindQueryOrFail[focusQuery](w, r)
	if !ok {
		return
	}

	from, to, err := analyticsWindow(analyticsRangeQuery{From: query.From, To: query.To}, s.location)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return
	}

	months, err := s.deps.Analytics.FocusMonths(ctx, query.Ref, from, to)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	body := focusResponse{
		Ref:    query.Ref,
		Months: make([]monthTotalResponse, 0, len(months)),
	}

	var spend, income int64

	for _, month := range months {
		spend += month.SpendMinor
		income += month.IncomeMinor
		body.Months = append(body.Months, monthTotalResponse{
			Month:       month.Month,
			SpendMinor:  strconv.FormatInt(month.SpendMinor, 10),
			IncomeMinor: strconv.FormatInt(month.IncomeMinor, 10),
			NetMinor:    strconv.FormatInt(month.NetMinor, 10),
		})
	}

	body.SpendMinor = strconv.FormatInt(spend, 10)
	body.IncomeMinor = strconv.FormatInt(income, 10)
	body.NetMinor = strconv.FormatInt(income-spend, 10)

	httpx.WriteJSON(w, http.StatusOK, body)
}
