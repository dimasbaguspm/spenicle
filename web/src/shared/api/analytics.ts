import type { components } from '@/shared/api/generated'

import type { Fixed } from './types'

type Schemas = components['schemas']

/** One payee or account read on its own: its months and what they add up to. */
export type FocusTotals = Fixed<Schemas['focusResponse']>

export type MonthTotal = Fixed<Schemas['monthTotalResponse']>
export type CategoryTotal = Fixed<Schemas['categoryTotalResponse']>
export type PayeeReport = Omit<Fixed<Schemas['payeeTotalResponse']>, 'payee_ref' | 'payee_name'> & {
  payee_ref?: string
  payee_name?: string
}
export type AccountFlow = Omit<
  Fixed<Schemas['accountFlowResponse']>,
  'previous_inflow_minor' | 'previous_outflow_minor' | 'previous_net_minor'
> & {
  previous_inflow_minor?: string
  previous_outflow_minor?: string
  previous_net_minor?: string
}
export type AnalyticsComparison = Fixed<Schemas['analyticsComparisonResponse']>
export type AnalyticsStats = Omit<
  Fixed<Schemas['analyticsStatsResponse']>,
  'busiest_on' | 'busiest_spend_minor'
> & {
  busiest_on?: string
  busiest_spend_minor?: string
}
export type AnalyticsOverview = Omit<
  Fixed<Schemas['analyticsOverviewResponse']>,
  | 'months'
  | 'categories'
  | 'payees'
  | 'accounts'
  | 'stats'
  | 'income_categories'
  | 'income_payees'
  | 'previous'
> & {
  months: MonthTotal[]
  categories: CategoryTotal[]
  payees: PayeeReport[]
  accounts: AccountFlow[]
  stats: AnalyticsStats
  income_categories: CategoryTotal[]
  income_payees: PayeeReport[]
  previous?: AnalyticsComparison
}
export type CategoryAnalytics = Omit<
  Fixed<Schemas['categoryAnalyticsResponse']>,
  'previous_categories'
> & {
  previous_categories?: CategoryTotal[]
}
export type CategoryMonth = { month: string; spend_minor: string }
export type CategorySeries = {
  account_ref: string
  account_name: string
  months: CategoryMonth[]
}
export type CategoryMonths = {
  from: string
  to: string
  kind: string
  bucket: string
  categories: CategorySeries[]
}
export type PayeeInsight = Omit<
  Fixed<Schemas['payeeInsightResponse']>,
  | 'payee_ref'
  | 'payee_name'
  | 'first_occurred_on'
  | 'last_occurred_on'
  | 'previous_spend_minor'
  | 'previous_income_minor'
> & {
  payee_ref?: string
  payee_name?: string
  first_occurred_on?: string
  last_occurred_on?: string
  previous_spend_minor?: string
  previous_income_minor?: string
}
export type PayeeAnalytics = Omit<Fixed<Schemas['payeeAnalyticsResponse']>, 'payees'> & {
  payees: PayeeInsight[]
}
export type NetWorthPoint = Fixed<Schemas['netWorthPointResponse']>
export type AccountTransfers = Fixed<Schemas['accountTransfersResponse']>
export type AccountAnalytics = Omit<
  Fixed<Schemas['accountAnalyticsResponse']>,
  'flows' | 'net_worth' | 'transfers'
> & {
  flows: AccountFlow[]
  net_worth: NetWorthPoint[]
  transfers: AccountTransfers
}
export type HabitWeekday = Fixed<Schemas['habitWeekdayResponse']>
export type HabitDay = Fixed<Schemas['habitDayResponse']>
export type HabitSource = Fixed<Schemas['habitSourceResponse']>
export type TopExpense = Omit<
  Fixed<Schemas['topExpenseResponse']>,
  'payee_ref' | 'payee_name' | 'category_ref' | 'category_name'
> & {
  payee_ref?: string
  payee_name?: string
  category_ref?: string
  category_name?: string
}
export type RecurringSplit = Fixed<Schemas['recurringSplitResponse']>
export type HabitAnalytics = Omit<
  Fixed<Schemas['habitAnalyticsResponse']>,
  'weekdays' | 'days' | 'sources' | 'recurring' | 'largest'
> & {
  weekdays: HabitWeekday[]
  days: HabitDay[]
  sources: HabitSource[]
  recurring: RecurringSplit
  largest: TopExpense[]
}
