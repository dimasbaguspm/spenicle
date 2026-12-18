import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type {
  AccountAnalytics,
  AnalyticsOverview,
  CategoryAnalytics,
  CategoryMonths,
  FocusTotals,
  HabitAnalytics,
  PayeeAnalytics,
} from '../../shared/api/types'
import type { AnalyticsQuery } from './model/filters'

/** The brief, once: months, category roots, payees, money accounts and two stats. */
export async function fetchOverview(query: AnalyticsQuery): Promise<AnalyticsOverview> {
  return unwrap<AnalyticsOverview>(
    api.GET('/api/analytics/overview', {
      params: { query },
    }),
  )
}

/** One payee or account, month by month: what its own page compares itself against. */
export async function fetchFocus(ref: string, from: string, to: string): Promise<FocusTotals> {
  return unwrap<FocusTotals>(
    api.GET('/api/analytics/focus', {
      params: { query: { ref, from, to } },
    }),
  )
}

function withoutCompare(query: AnalyticsQuery): AnalyticsQuery {
  const out: AnalyticsQuery = { from: query.from, to: query.to }

  if (query.account_ref !== undefined) {
    out.account_ref = query.account_ref
  }

  if (query.category_ref !== undefined) {
    out.category_ref = query.category_ref
  }

  if (query.payee_ref !== undefined) {
    out.payee_ref = query.payee_ref
  }

  if (query.source !== undefined) {
    out.source = query.source
  }

  return out
}

/** One category per month, in the filtered scope: the spending and income trends. */
export async function fetchCategoryMonths(
  query: AnalyticsQuery,
  kind: 'expense' | 'income',
): Promise<CategoryMonths> {
  return unwrap<CategoryMonths>(
    api.GET('/api/analytics/categories', {
      params: {
        query: {
          ...withoutCompare(query),
          kind,
          bucket: 'month',
        },
      },
    }),
  )
}

/** Category totals plus, when asked, the prior window's totals for movers. */
export async function fetchCategoryTotals(
  query: AnalyticsQuery,
  kind: 'expense' | 'income',
  compare: boolean,
): Promise<CategoryAnalytics> {
  return unwrap<CategoryAnalytics>(
    api.GET('/api/analytics/categories', {
      params: {
        query: {
          ...query,
          kind,
          ...(compare ? { compare: 'previous' } : {}),
        },
      },
    }),
  )
}

export async function fetchPayees(query: AnalyticsQuery): Promise<PayeeAnalytics> {
  return unwrap<PayeeAnalytics>(
    api.GET('/api/analytics/payees', {
      params: { query },
    }),
  )
}

export async function fetchAccounts(query: AnalyticsQuery): Promise<AccountAnalytics> {
  return unwrap<AccountAnalytics>(
    api.GET('/api/analytics/accounts', {
      params: { query },
    }),
  )
}

export async function fetchHabits(query: AnalyticsQuery): Promise<HabitAnalytics> {
  return unwrap<HabitAnalytics>(
    api.GET('/api/analytics/habits', {
      params: { query },
    }),
  )
}
