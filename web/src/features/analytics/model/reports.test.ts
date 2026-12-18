import { describe, expect, it } from 'vitest'

import type { CategoryMonths, CategoryTotal } from '@/shared/api/types'

import {
  averageMinor,
  categoryLineColors,
  categoryLineSeries,
  categoryMonthSeries,
  categoryMovers,
  categorySeriesRows,
  monthKeys,
  sharePercent,
} from './reports'

describe('analytics report math', () => {
  it('rounds averages half away from zero', () => {
    expect(averageMinor('22000', 3)).toBe('7333')
    expect(averageMinor('5', 2)).toBe('3')
    expect(averageMinor('-5', 2)).toBe('-3')
    expect(averageMinor('100', 0)).toBe('0')
  })

  it('rounds shares and lists every calendar month across a year boundary', () => {
    expect(sharePercent('10800000', '27801000')).toBe(39)
    expect(monthKeys('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
  })

  it('flattens income category series to positive magnitudes sorted by total', () => {
    const report: CategoryMonths = {
      from: '2026-01-01',
      to: '2026-02-28',
      kind: 'income',
      bucket: 'month',
      categories: [
        {
          account_ref: 'a',
          account_name: 'Small',
          months: [{ month: '2026-01', spend_minor: '-5000' }],
        },
        {
          account_ref: 'b',
          account_name: 'Big',
          months: [
            { month: '2026-01', spend_minor: '-10000' },
            { month: '2026-02', spend_minor: '-20000' },
          ],
        },
      ],
    }

    const rows = categorySeriesRows(report)
    expect(rows.map((row) => [row.name, row.total])).toEqual([
      ['Big', '30000'],
      ['Small', '5000'],
    ])
    expect(rows[0]?.months.get('2026-02')).toBe('20000')
  })

  it('builds a zero-filled stacked month series with descending opacity per category', () => {
    const rows = [
      {
        ref: 'food',
        name: 'Food',
        total: '15000',
        months: new Map([
          ['2026-01', '5000'],
          ['2026-02', '10000'],
        ]),
      },
      {
        ref: 'travel',
        name: 'Travel',
        total: '4000',
        months: new Map([['2026-02', '4000']]),
      },
    ]

    const series = categoryMonthSeries(rows, ['2026-01', '2026-02'], 'var(--spend)')
    expect(series[0]).toMatchObject({
      key: 'food',
      label: 'Food',
      color: 'var(--spend)',
      values: [5000, 10000],
    })
    expect(series[1]).toMatchObject({
      key: 'travel',
      label: 'Travel',
      color: 'var(--spend)',
      values: [0, 4000],
    })
    expect(series[0]?.opacity).toBeGreaterThan(series[1]?.opacity ?? 0)
  })

  it('caps line series at five distinct colours and folds the rest into Other', () => {
    const rows = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((ref, index) => ({
      ref,
      name: ref.toUpperCase(),
      total: String(100 - index * 10),
      months: new Map([['2026-02', String(100 - index * 10)]]),
    }))

    const series = categoryLineSeries(rows, ['2026-01', '2026-02'], 'Other')
    expect(series).toHaveLength(6)
    expect(series.slice(0, 5).map((item) => item.color)).toEqual([...categoryLineColors])
    expect(series[5]).toMatchObject({
      key: 'other',
      label: 'Other',
      color: 'var(--feature-analytics-category-other)',
      values: [0, 90],
    })
    expect(new Set(series.map((item) => item.color)).size).toBe(6)
  })

  it('unions current and prior categories for movers and sorts by absolute change', () => {
    const current: CategoryTotal[] = [
      {
        account_ref: 'food',
        account_name: 'Food',
        amount_minor: '15000',
        first_occurred_on: '2026-02-01',
        last_occurred_on: '2026-02-01',
      },
      {
        account_ref: 'travel',
        account_name: 'Travel',
        amount_minor: '4000',
        first_occurred_on: '2026-02-01',
        last_occurred_on: '2026-02-01',
      },
    ]
    const previous: CategoryTotal[] = [
      {
        account_ref: 'food',
        account_name: 'Food',
        amount_minor: '10000',
        first_occurred_on: '2026-01-01',
        last_occurred_on: '2026-01-01',
      },
      {
        account_ref: 'old',
        account_name: 'Old',
        amount_minor: '9000',
        first_occurred_on: '2026-01-01',
        last_occurred_on: '2026-01-01',
      },
    ]

    const movers = categoryMovers(current, previous)
    expect(movers.map((row) => [row.ref, row.delta, row.current, row.previous])).toEqual([
      ['old', '-9000', '0', '9000'],
      ['food', '5000', '15000', '10000'],
      ['travel', '4000', '4000', '0'],
    ])
  })
})
