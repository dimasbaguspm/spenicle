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

type payeeInsightResponse struct {
	PayeeRef            string `json:"payee_ref,omitempty"             pattern:"^[0-9a-f]{32}$"`
	PayeeName           string `json:"payee_name,omitempty"`
	SpendMinor          string `json:"spend_minor"                     pattern:"^[+-]?[0-9]+$"`
	IncomeMinor         string `json:"income_minor"                    pattern:"^[+-]?[0-9]+$"`
	SpendEntries        int    `json:"spend_entries"`
	IncomeEntries       int    `json:"income_entries"`
	AverageSpendMinor   string `json:"average_spend_minor"             pattern:"^[+-]?[0-9]+$"`
	FirstOccurredOn     string `format:"date"                          json:"first_occurred_on,omitempty"`
	LastOccurredOn      string `format:"date"                          json:"last_occurred_on,omitempty"`
	PreviousSpendMinor  string `json:"previous_spend_minor,omitempty"  pattern:"^[+-]?[0-9]+$"`
	PreviousIncomeMinor string `json:"previous_income_minor,omitempty" pattern:"^[+-]?[0-9]+$"`
}

type payeeAnalyticsResponse struct {
	From   string                 `format:"date" json:"from"`
	To     string                 `format:"date" json:"to"`
	Payees []payeeInsightResponse `json:"payees"`
}

func roundedAverageMinor(total int64, count int) int64 {
	if count <= 0 {
		return 0
	}

	divisor := int64(count)
	if total < 0 {
		return -((-total + divisor/2) / divisor)
	}

	return (total + divisor/2) / divisor
}

func toPayeeInsightResponse(row entity.PayeeInsight) payeeInsightResponse {
	return payeeInsightResponse{
		PayeeRef:          row.PayeeRef,
		PayeeName:         row.PayeeName,
		SpendMinor:        strconv.FormatInt(row.SpendMinor, 10),
		IncomeMinor:       strconv.FormatInt(row.IncomeMinor, 10),
		SpendEntries:      row.SpendEntries,
		IncomeEntries:     row.IncomeEntries,
		AverageSpendMinor: strconv.FormatInt(roundedAverageMinor(row.SpendMinor, row.SpendEntries), 10),
		FirstOccurredOn:   row.FirstOccurredOn,
		LastOccurredOn:    row.LastOccurredOn,
	}
}

// @Summary     Payees ranked with spend, income and frequency
// @Description One row per payee in the filtered scope, named and unnamed. Filters apply at entry level; compare=previous adds the prior window's spend and income per payee.
// @Tags        analytics
// @Produce     json
// @Param       from query string false "window start, RFC3339 or date"
// @Param       to query string false "window end"
// @Param       account_ref query string false "account refs, comma-separated"
// @Param       category_ref query string false "category refs, comma-separated"
// @Param       payee_ref query string false "payee refs, comma-separated"
// @Param       source query string false "entry sources, comma-separated"
// @Param       compare query string false "previous to add the prior window"
// @Success     200 {object} payeeAnalyticsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/analytics/payees [get]
func (s *Server) PayeeAnalytics(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Analytics.Payees")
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

	rows, err := s.deps.Analytics.PayeeInsights(ctx, filter)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	previousRows, previousByRef, err := s.previousPayeeRows(ctx, query, filter, from, to)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out := payeeAnalyticsResponseOf(
		rows, previousRows, previousByRef, query.Compare == analyticsComparePrevious,
		from.Format(constant.DateLayout), to.Format(constant.DateLayout),
	)

	httpx.WriteJSON(w, http.StatusOK, out)
}

func payeeAnalyticsResponseOf(
	rows, previousRows []entity.PayeeInsight,
	previousByRef map[string]entity.PayeeInsight,
	compare bool,
	from, to string,
) payeeAnalyticsResponse {
	out := payeeAnalyticsResponse{
		From:   from,
		To:     to,
		Payees: make([]payeeInsightResponse, 0, len(rows)),
	}
	seen := make(map[string]bool, len(rows))

	for _, row := range rows {
		response := toPayeeInsightResponse(row)
		if compare {
			previous, found := previousByRef[row.PayeeRef]
			if found {
				response.PreviousSpendMinor = strconv.FormatInt(previous.SpendMinor, 10)
				response.PreviousIncomeMinor = strconv.FormatInt(previous.IncomeMinor, 10)
			} else {
				response.PreviousSpendMinor = "0"
				response.PreviousIncomeMinor = "0"
			}
		}

		out.Payees = append(out.Payees, response)
		seen[row.PayeeRef] = true
	}

	if compare {
		for _, previous := range previousRows {
			if seen[previous.PayeeRef] {
				continue
			}

			out.Payees = append(out.Payees, payeeInsightResponse{
				PayeeRef:            previous.PayeeRef,
				PayeeName:           previous.PayeeName,
				SpendMinor:          "0",
				IncomeMinor:         "0",
				AverageSpendMinor:   "0",
				PreviousSpendMinor:  strconv.FormatInt(previous.SpendMinor, 10),
				PreviousIncomeMinor: strconv.FormatInt(previous.IncomeMinor, 10),
			})
		}
	}

	return out
}

func (s *Server) previousPayeeRows(
	ctx context.Context,
	query analyticsFilterQuery,
	filter entity.AnalyticsFilter,
	from, to time.Time,
) ([]entity.PayeeInsight, map[string]entity.PayeeInsight, error) {
	if query.Compare != analyticsComparePrevious {
		return nil, nil, nil
	}

	previousFrom, previousTo := analyticsPreviousWindow(from, to)

	rows, err := s.deps.Analytics.PayeeInsights(ctx, filter.InWindow(previousFrom, previousTo))
	if err != nil {
		return nil, nil, err
	}

	byRef := make(map[string]entity.PayeeInsight, len(rows))
	for _, row := range rows {
		byRef[row.PayeeRef] = row
	}

	return rows, byRef, nil
}

type netWorthPointResponse struct {
	Month            string `json:"month"`
	AssetsMinor      string `json:"assets_minor"      pattern:"^[+-]?[0-9]+$"`
	LiabilitiesMinor string `json:"liabilities_minor" pattern:"^[+-]?[0-9]+$"`
	NetWorthMinor    string `json:"net_worth_minor"   pattern:"^[+-]?[0-9]+$"`
}

type accountTransfersResponse struct {
	Entries     int    `json:"entries"`
	AmountMinor string `json:"amount_minor" pattern:"^[+-]?[0-9]+$"`
}

type accountAnalyticsResponse struct {
	From      string                   `format:"date"    json:"from"`
	To        string                   `format:"date"    json:"to"`
	Flows     []accountFlowResponse    `json:"flows"`
	NetWorth  []netWorthPointResponse  `json:"net_worth"`
	Transfers accountTransfersResponse `json:"transfers"`
}

func accountFlowRows(
	flows []entity.AccountFlow,
	previous map[string]entity.AccountFlow,
	compare bool,
) []accountFlowResponse {
	rows := make([]accountFlowResponse, 0, len(flows))
	for _, flow := range flows {
		rows = append(rows, accountFlowResponse{
			AccountRef:   flow.AccountRef,
			AccountName:  flow.AccountName,
			Kind:         flow.Kind,
			InflowMinor:  strconv.FormatInt(flow.InflowMinor, 10),
			OutflowMinor: strconv.FormatInt(flow.OutflowMinor, 10),
			NetMinor:     strconv.FormatInt(flow.NetMinor, 10),
		})
	}

	if !compare {
		return rows
	}

	for index, flow := range flows {
		previousFlow, found := previous[flow.AccountRef]
		if !found {
			previousFlow = entity.AccountFlow{}
		}

		rows[index].PreviousInflowMinor = strconv.FormatInt(previousFlow.InflowMinor, 10)
		rows[index].PreviousOutflowMinor = strconv.FormatInt(previousFlow.OutflowMinor, 10)
		rows[index].PreviousNetMinor = strconv.FormatInt(previousFlow.NetMinor, 10)
	}

	return rows
}

// @Summary     Account flows, transfers and a net-worth series
// @Description Flows narrow to the selected money accounts. Net worth is the asset-and-liability balance series for those accounts, ignoring category, payee and source filters; transfers are entries moving between two money accounts. compare=previous adds prior-window flows.
// @Tags        analytics
// @Produce     json
// @Param       from query string false "window start, RFC3339 or date"
// @Param       to query string false "window end"
// @Param       account_ref query string false "account refs, comma-separated"
// @Param       category_ref query string false "category refs, comma-separated"
// @Param       payee_ref query string false "payee refs, comma-separated"
// @Param       source query string false "entry sources, comma-separated"
// @Param       compare query string false "previous to add prior-window flows"
// @Success     200 {object} accountAnalyticsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/analytics/accounts [get]
func (s *Server) AccountAnalytics(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Analytics.Accounts")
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

	balanceFilter := filter
	balanceFilter.CategoryRefs = nil
	balanceFilter.PayeeRefs = nil
	balanceFilter.Sources = nil

	report, err := s.deps.Analytics.AccountReport(ctx, filter, balanceFilter)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	var previousFlows map[string]entity.AccountFlow

	compare := query.Compare == analyticsComparePrevious

	if compare {
		previousFrom, previousTo := analyticsPreviousWindow(from, to)

		previous, previousErr := s.deps.Analytics.AccountFlows(ctx,
			balanceScopedFilter(filter, previousFrom, previousTo))
		if previousErr != nil {
			s.writeClassified(ctx, w, previousErr)

			return
		}

		previousFlows = make(map[string]entity.AccountFlow, len(previous))
		for _, flow := range previous {
			previousFlows[flow.AccountRef] = flow
		}
	}

	netWorth := make([]netWorthPointResponse, 0, len(report.NetWorth))
	for _, point := range report.NetWorth {
		netWorth = append(netWorth, netWorthPointResponse{
			Month:            point.Month,
			AssetsMinor:      strconv.FormatInt(point.AssetsMinor, 10),
			LiabilitiesMinor: strconv.FormatInt(point.LiabilitiesMinor, 10),
			NetWorthMinor:    strconv.FormatInt(point.NetWorthMinor, 10),
		})
	}

	httpx.WriteJSON(w, http.StatusOK, accountAnalyticsResponse{
		From:     from.Format(constant.DateLayout),
		To:       to.Format(constant.DateLayout),
		Flows:    accountFlowRows(report.Flows, previousFlows, compare),
		NetWorth: netWorth,
		Transfers: accountTransfersResponse{
			Entries:     report.TransferEntries,
			AmountMinor: strconv.FormatInt(report.TransferMinor, 10),
		},
	})
}

func balanceScopedFilter(
	filter entity.AnalyticsFilter,
	from, to time.Time,
) entity.AnalyticsFilter {
	scoped := filter.InWindow(from, to)
	scoped.CategoryRefs = nil
	scoped.PayeeRefs = nil
	scoped.Sources = nil

	return scoped
}

type habitWeekdayResponse struct {
	Weekday    int    `json:"weekday"`
	SpendMinor string `json:"spend_minor" pattern:"^[+-]?[0-9]+$"`
	Entries    int    `json:"entries"`
}

type habitDayResponse struct {
	Day        int    `json:"day"`
	SpendMinor string `json:"spend_minor" pattern:"^[+-]?[0-9]+$"`
	Entries    int    `json:"entries"`
}

type habitSourceResponse struct {
	Source      string `json:"source"`
	SpendMinor  string `json:"spend_minor"  pattern:"^[+-]?[0-9]+$"`
	IncomeMinor string `json:"income_minor" pattern:"^[+-]?[0-9]+$"`
	Entries     int    `json:"entries"`
}

type topExpenseResponse struct {
	EntryRef     string `json:"entry_ref"               pattern:"^[0-9a-f]{32}$"`
	OccurredOn   string `format:"date"                  json:"occurred_on"`
	PayeeRef     string `json:"payee_ref,omitempty"     pattern:"^[0-9a-f]{32}$"`
	PayeeName    string `json:"payee_name,omitempty"`
	CategoryRef  string `json:"category_ref,omitempty"  pattern:"^[0-9a-f]{32}$"`
	CategoryName string `json:"category_name,omitempty"`
	Source       string `json:"source"`
	AmountMinor  string `json:"amount_minor"            pattern:"^[+-]?[0-9]+$"`
}

type recurringSplitResponse struct {
	SpendMinor      string `json:"spend_minor"       pattern:"^[+-]?[0-9]+$"`
	OtherSpendMinor string `json:"other_spend_minor" pattern:"^[+-]?[0-9]+$"`
	Entries         int    `json:"entries"`
	OtherEntries    int    `json:"other_entries"`
}

type habitAnalyticsResponse struct {
	From                string                 `format:"date"                json:"from"`
	To                  string                 `format:"date"                json:"to"`
	Weekdays            []habitWeekdayResponse `json:"weekdays"`
	Days                []habitDayResponse     `json:"days"`
	Sources             []habitSourceResponse  `json:"sources"`
	Recurring           recurringSplitResponse `json:"recurring"`
	Largest             []topExpenseResponse   `json:"largest"`
	AverageExpenseMinor string                 `json:"average_expense_minor" pattern:"^[+-]?[0-9]+$"`
}

// @Summary     Spending habits: weekdays, days, sources, recurring share and outliers
// @Description Weekday buckets run Monday=0 through Sunday=6; day buckets run 1 through 31. Sources and the recurring split count live entries in the same filtered scope; largest lists the biggest expense entries and the average is over every expense entry in scope.
// @Tags        analytics
// @Produce     json
// @Param       from query string false "window start, RFC3339 or date"
// @Param       to query string false "window end"
// @Param       account_ref query string false "account refs, comma-separated"
// @Param       category_ref query string false "category refs, comma-separated"
// @Param       payee_ref query string false "payee refs, comma-separated"
// @Param       source query string false "entry sources, comma-separated"
// @Success     200 {object} habitAnalyticsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/analytics/habits [get]
func (s *Server) HabitAnalytics(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Analytics.Habits")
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

	report, err := s.deps.Analytics.HabitReport(ctx, filter)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	out := habitAnalyticsResponseOf(
		from.Format(constant.DateLayout), to.Format(constant.DateLayout), report,
	)

	httpx.WriteJSON(w, http.StatusOK, out)
}

func habitAnalyticsResponseOf(
	from, to string,
	report entity.HabitReport,
) habitAnalyticsResponse {
	out := habitAnalyticsResponse{
		From:                from,
		To:                  to,
		Weekdays:            make([]habitWeekdayResponse, 0, len(report.Weekdays)),
		Days:                make([]habitDayResponse, 0, len(report.Days)),
		Largest:             make([]topExpenseResponse, 0, len(report.Largest)),
		AverageExpenseMinor: strconv.FormatInt(report.AverageExpenseMinor, 10),
	}

	for _, bucket := range report.Weekdays {
		out.Weekdays = append(out.Weekdays, habitWeekdayResponse{
			Weekday:    bucket.Weekday,
			SpendMinor: strconv.FormatInt(bucket.SpendMinor, 10),
			Entries:    bucket.Entries,
		})
	}

	for _, bucket := range report.Days {
		out.Days = append(out.Days, habitDayResponse{
			Day:        bucket.Day,
			SpendMinor: strconv.FormatInt(bucket.SpendMinor, 10),
			Entries:    bucket.Entries,
		})
	}

	out.Sources, out.Recurring = habitSourcesResponse(report.Sources)

	for _, expense := range report.Largest {
		out.Largest = append(out.Largest, topExpenseResponse{
			EntryRef:     expense.EntryRef,
			OccurredOn:   expense.OccurredOn,
			PayeeRef:     expense.PayeeRef,
			PayeeName:    expense.PayeeName,
			CategoryRef:  expense.CategoryRef,
			CategoryName: expense.CategoryName,
			Source:       expense.Source,
			AmountMinor:  strconv.FormatInt(expense.AmountMinor, 10),
		})
	}

	return out
}

func habitSourcesResponse(
	sources []entity.HabitSource,
) ([]habitSourceResponse, recurringSplitResponse) {
	out := make([]habitSourceResponse, 0, len(sources))

	var (
		recurringSpend, otherSpend     int64
		recurringEntries, otherEntries int
	)

	for _, source := range sources {
		out = append(out, habitSourceResponse{
			Source:      source.Source,
			SpendMinor:  strconv.FormatInt(source.SpendMinor, 10),
			IncomeMinor: strconv.FormatInt(source.IncomeMinor, 10),
			Entries:     source.Entries,
		})

		if source.Source == constant.EntrySourceRecurring {
			recurringSpend = source.SpendMinor
			recurringEntries = source.Entries
		} else {
			otherSpend += source.SpendMinor
			otherEntries += source.Entries
		}
	}

	return out, recurringSplitResponse{
		SpendMinor:      strconv.FormatInt(recurringSpend, 10),
		OtherSpendMinor: strconv.FormatInt(otherSpend, 10),
		Entries:         recurringEntries,
		OtherEntries:    otherEntries,
	}
}
