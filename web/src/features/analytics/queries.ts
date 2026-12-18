import { useQuery } from '@tanstack/react-query'

import {
  fetchAccounts,
  fetchCategoryMonths,
  fetchCategoryTotals,
  fetchFocus,
  fetchHabits,
  fetchOverview,
  fetchPayees,
} from './api'
import type { AnalyticsQuery } from './model/filters'

/** The one call the overview screen makes: everything the brief draws arrives together. */
export function useOverview(query: AnalyticsQuery) {
  return useQuery({
    queryKey: ['analytics', 'overview', query],
    queryFn: () => fetchOverview(query),
  })
}

/** One category series table per kind, narrowed by the same filters as every report. */
export function useCategoryMonths(
  query: AnalyticsQuery,
  kind: 'expense' | 'income',
  enabled = true,
) {
  return useQuery({
    queryKey: ['analytics', 'category-months', kind, query],
    queryFn: () => fetchCategoryMonths(query, kind),
    enabled,
  })
}

/** Totals plus the prior window's totals, for the compare view. */
export function useCategoryTotals(
  query: AnalyticsQuery,
  kind: 'expense' | 'income',
  enabled = true,
) {
  return useQuery({
    queryKey: ['analytics', 'category-totals', kind, query],
    queryFn: () => fetchCategoryTotals(query, kind, true),
    enabled,
  })
}

export function usePayees(query: AnalyticsQuery, enabled = true) {
  return useQuery({
    queryKey: ['analytics', 'payees', query],
    queryFn: () => fetchPayees(query),
    enabled,
  })
}

export function useAccounts(query: AnalyticsQuery, enabled = true) {
  return useQuery({
    queryKey: ['analytics', 'accounts', query],
    queryFn: () => fetchAccounts(query),
    enabled,
  })
}

export function useHabits(query: AnalyticsQuery, enabled = true) {
  return useQuery({
    queryKey: ['analytics', 'habits', query],
    queryFn: () => fetchHabits(query),
    enabled,
  })
}

/** The focused read: one payee or one account, over the same window as the brief beside it. */
export function useFocus(ref: string, from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'focus', ref, from, to],
    queryFn: () => fetchFocus(ref, from, to),
    enabled: ref !== '',
  })
}
