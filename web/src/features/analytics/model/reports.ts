import type { CategoryMonths, CategoryTotal, MonthTotal } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'

export function absMinor(value: string | undefined): string {
  const amount = BigInt(value ?? '0')

  return (amount < 0n ? -amount : amount).toString()
}

export function minorNumber(value: string | undefined): number {
  return Number(BigInt(value ?? '0'))
}

export function displayMinor(value: string | undefined, scale: MoneyScale): string {
  return formatMoney(value ?? '0', scale.units).toDisplay()
}

export function absoluteDisplay(value: string | undefined, scale: MoneyScale): string {
  return formatMoney(absMinor(value), scale.units).toDisplay()
}

/** Percent change against the prior window; null when there is nothing to compare. */
export function changeShare(current: string, previous: string | undefined): number | null {
  if (previous === undefined) {
    return null
  }

  const before = BigInt(previous)
  if (before === 0n) {
    return null
  }

  const after = BigInt(current)
  const difference = after - before

  return Math.round((Number(difference) * 100) / Number(before))
}

export function percentLabel(share: number): string {
  return `${share > 0 ? '+' : ''}${String(share)}%`
}

/** The equally long window immediately before `from..to`, inclusive on both ends. */
export function previousWindow(from: string, to: string): { from: string; to: string } {
  const start = new Date(`${from}T00:00:00Z`)
  const end = new Date(`${to}T00:00:00Z`)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return { from, to }
  }

  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1)
  const previousTo = new Date(start)
  previousTo.setUTCDate(previousTo.getUTCDate() - 1)
  const previousFrom = new Date(previousTo)
  previousFrom.setUTCDate(previousFrom.getUTCDate() - (days - 1))

  return {
    from: previousFrom.toISOString().slice(0, 10),
    to: previousTo.toISOString().slice(0, 10),
  }
}

/** Whole-number average in minor units, rounded half away from zero. */
export function averageMinor(total: string, count: number): string {
  if (count <= 0) {
    return '0'
  }

  const amount = BigInt(total)
  const divisor = BigInt(count)
  const magnitude = amount < 0n ? -amount : amount
  const rounded = (magnitude + divisor / 2n) / divisor

  return (amount < 0n ? -rounded : rounded).toString()
}

export function sharePercent(part: string, whole: string): number {
  const total = BigInt(whole)
  if (total === 0n) {
    return 0
  }

  return Math.round((Number(BigInt(part)) * 100) / Number(total))
}

/** Every calendar month in a window, oldest first. */
export function monthKeys(from: string, to: string): string[] {
  const [fromYear = 0, fromMonth = 1] = from.split('-').map(Number)
  const [toYear = 0, toMonth = 1] = to.split('-').map(Number)
  const out: string[] = []

  let cursor = new Date(Date.UTC(fromYear, fromMonth - 1, 1))
  const end = new Date(Date.UTC(toYear, toMonth - 1, 1))

  while (cursor.getTime() <= end.getTime()) {
    out.push(cursor.toISOString().slice(0, 7))
    cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
  }

  return out
}

export function monthText(month: string): string {
  return formatDate(`${month}-01`, DateFormat.Month)
}

export function totalMonths(months: readonly MonthTotal[]): {
  spend: string
  income: string
  net: string
} {
  let spend = 0n
  let income = 0n

  for (const month of months) {
    spend += BigInt(month.spend_minor)
    income += BigInt(month.income_minor)
  }

  return {
    spend: spend.toString(),
    income: income.toString(),
    net: (income - spend).toString(),
  }
}

export type CategorySeriesRow = {
  ref: string
  name: string
  total: string
  months: Map<string, string>
}

/** A category series flattened to magnitudes and sorted by total, both sides reading positive. */
export function categorySeriesRows(report: CategoryMonths | undefined): CategorySeriesRow[] {
  if (report === undefined) {
    return []
  }

  return report.categories
    .map((category) => {
      const months = new Map<string, string>()
      let total = 0n

      for (const month of category.months) {
        const value = BigInt(absMinor(month.spend_minor))
        months.set(month.month, value.toString())
        total += value
      }

      return {
        ref: category.account_ref,
        name: category.account_name,
        total: total.toString(),
        months,
      }
    })
    .filter((row) => BigInt(row.total) !== 0n)
    .toSorted((left, right) => Number(BigInt(right.total) - BigInt(left.total)))
}

export type CategoryMonthSeries = {
  key: string
  label: string
  color: string
  opacity: number
  values: number[]
}

export type CategoryMonthSeriesRow = CategorySeriesRow & {
  key: string
  label: string
  color: string
  opacity: number
  values: number[]
}

/** Every category as a stacked month series, shaded from strongest to faintest in rank order. */
export function categoryMonthSeries(
  rows: readonly CategorySeriesRow[],
  months: readonly string[],
  color: string,
): CategoryMonthSeriesRow[] {
  return rows.map((row, index) => ({
    ...row,
    key: row.ref,
    label: row.name,
    color,
    opacity: Math.max(0.18, Math.round((0.95 - index * 0.07) * 100) / 100),
    values: months.map((month) => minorNumber(row.months.get(month) ?? '0')),
  }))
}

export const categoryLineColors = [
  'var(--feature-analytics-category-1)',
  'var(--feature-analytics-category-2)',
  'var(--feature-analytics-category-3)',
  'var(--feature-analytics-category-4)',
  'var(--feature-analytics-category-5)',
] as const

export const categoryOtherColor = 'var(--feature-analytics-category-other)'

/** Top five categories as distinct-colour lines, with every remaining category folded into Other. */
export function categoryLineSeries(
  rows: readonly CategorySeriesRow[],
  months: readonly string[],
  otherLabel: string,
): CategoryMonthSeries[] {
  const top = rows.slice(0, categoryLineColors.length)
  const rest = rows.slice(categoryLineColors.length)
  const series: CategoryMonthSeries[] = top.map((row, index) => ({
    key: row.ref,
    label: row.name,
    color: categoryLineColors[index] ?? categoryOtherColor,
    opacity: 1,
    values: months.map((month) => minorNumber(row.months.get(month) ?? '0')),
  }))

  if (rest.length > 0) {
    series.push({
      key: 'other',
      label: otherLabel,
      color: categoryOtherColor,
      opacity: 1,
      values: months.map((month) =>
        rest.reduce((sum, row) => sum + minorNumber(row.months.get(month) ?? '0'), 0),
      ),
    })
  }

  return series
}

export type CategoryMover = {
  ref: string
  name: string
  current: string
  previous: string
  delta: string
  share: number | null
}

/** Categories that moved most between the current and prior windows, either direction. */
export function categoryMovers(
  current: readonly CategoryTotal[],
  previous: readonly CategoryTotal[] | undefined,
): CategoryMover[] {
  if (previous === undefined) {
    return []
  }

  const before = new Map(previous.map((row) => [row.account_ref, absMinor(row.amount_minor)]))
  const after = new Map(current.map((row) => [row.account_ref, absMinor(row.amount_minor)]))
  const names = new Map([...current, ...previous].map((row) => [row.account_ref, row.account_name]))
  const refs = new Set([...before.keys(), ...after.keys()])
  const rows: CategoryMover[] = []

  for (const ref of refs) {
    const now = after.get(ref) ?? '0'
    const then = before.get(ref) ?? '0'
    const delta = BigInt(now) - BigInt(then)

    if (delta === 0n) {
      continue
    }

    rows.push({
      ref,
      name: names.get(ref) ?? ref,
      current: now,
      previous: then,
      delta: delta.toString(),
      share: changeShare(now, then),
    })
  }

  return rows.toSorted((left, right) => {
    const a = BigInt(left.delta)
    const b = BigInt(right.delta)
    const magnitudeA = a < 0n ? -a : a
    const magnitudeB = b < 0n ? -b : b

    return Number(magnitudeB - magnitudeA)
  })
}
