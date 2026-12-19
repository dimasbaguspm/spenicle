import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { Anchor } from '@/shared/ui/primitives/anchor'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'

import { CategoryBars } from './category-bars'
import { ReportState } from './report-state'
import { StatGrid, type StatItem } from './stat-grid'
import type { AnalyticsQuery } from '../model/filters'
import {
  averageMinor,
  categorySeriesRows,
  changeShare,
  displayMinor,
  percentLabel,
  sharePercent,
} from '../model/reports'
import { useCategoryMonths, usePayees } from '../queries'

export function MerchantsReport({ query }: { query: AnalyticsQuery }) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const { scale } = useMoney()
  const payeesQuery = usePayees(query)
  const [selected, setSelected] = useState('')
  const compare = query.compare === 'previous'

  const all = payeesQuery.data?.payees ?? []
  const rows = all
    .filter((row) => BigInt(row.spend_minor) > 0n)
    .toSorted((left, right) => Number(BigInt(right.spend_minor) - BigInt(left.spend_minor)))
  const selectedRow = rows.find((row) => row.payee_ref === selected) ?? rows[0]
  const selectedRef = selectedRow?.payee_ref ?? ''
  const detailQuery: AnalyticsQuery = { ...query, payee_ref: selectedRef }
  const detail = useCategoryMonths(detailQuery, 'expense', selectedRef !== '')

  if (payeesQuery.data === undefined) {
    return <ReportState error={payeesQuery.error} />
  }

  const total = rows.reduce((sum, row) => sum + BigInt(row.spend_minor), 0n).toString()
  const entries = rows.reduce((sum, row) => sum + row.spend_entries, 0)
  const average = averageMinor(total, entries)
  const top = rows[0]
  const frequent = rows.toSorted((left, right) => right.spend_entries - left.spend_entries)[0]
  const previousTotal = rows.reduce((sum, row) => sum + BigInt(row.previous_spend_minor ?? '0'), 0n)
  const share = compare ? changeShare(total, previousTotal.toString()) : null
  const hasPrior = !compare || previousTotal !== 0n
  const delta: StatItem['delta'] = compare
    ? {
        text:
          share === null
            ? t('analytics.noPrior')
            : t('analytics.vsPrevious', { value: percentLabel(share) }),
        tone: share === null ? 'neutral' : share <= 0 ? 'good' : 'bad',
      }
    : undefined

  const stats: StatItem[] = [
    {
      key: 'total',
      label: t('analytics.merchants.total'),
      value: displayMinor(total, scale),
      delta,
    },
    {
      key: 'top',
      label: t('analytics.merchants.top'),
      value: top === undefined ? '—' : displayMinor(top.spend_minor, scale),
      caption:
        top === undefined ? undefined : (
          <>
            {top.payee_ref === undefined ? (
              top.payee_name?.trim() || t('analytics.merchants.noPayee')
            ) : (
              <Anchor {...deeplink.payee(top.payee_ref)}>
                {top.payee_name?.trim() || t('analytics.merchants.noPayee')}
              </Anchor>
            )}
            {' · '}
            {t('analytics.report.share', {
              share: sharePercent(top.spend_minor, total),
            })}
          </>
        ),
    },
    {
      key: 'frequent',
      label: t('analytics.merchants.frequent'),
      value: frequent === undefined ? '—' : String(frequent.spend_entries),
      caption:
        frequent === undefined ? undefined : (
          <>
            {frequent.payee_ref === undefined ? (
              frequent.payee_name?.trim() || t('analytics.merchants.noPayee')
            ) : (
              <Anchor {...deeplink.payee(frequent.payee_ref)}>
                {frequent.payee_name?.trim() || t('analytics.merchants.noPayee')}
              </Anchor>
            )}
            {' · '}
            {t('analytics.report.entries', { count: frequent.spend_entries })}
          </>
        ),
    },
    {
      key: 'average',
      label: t('analytics.merchants.averageTicket'),
      value: displayMinor(average, scale),
      caption: t('analytics.report.entries', { count: entries }),
    },
  ]

  const allDetailRows = categorySeriesRows(detail.data)
  const detailRows = allDetailRows.slice(0, 8)
  const detailTotal = allDetailRows.reduce((sum, row) => sum + BigInt(row.total), 0n).toString()
  const shown = rows.slice(0, 12)
  const rest = rows.length - shown.length

  return (
    <>
      <StatGrid items={stats} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel gap="4" pad="md">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('analytics.merchants.league')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.merchants.leagueHint')}
            </Text>
          </div>

          {rows.length === 0 ? (
            <Text as="p" tone="muted">
              {t('analytics.merchants.empty')}
            </Text>
          ) : (
            <div className="space-y-1">
              {shown.map((row, index) => {
                const key = row.payee_ref ?? `unnamed-${String(index)}`
                const name = row.payee_name?.trim() || t('analytics.merchants.noPayee')
                const active = selectedRow?.payee_ref === row.payee_ref && selectedRef !== ''
                const rowShare = compare
                  ? changeShare(row.spend_minor, row.previous_spend_minor)
                  : null
                const hasPrevious =
                  compare &&
                  row.previous_spend_minor !== undefined &&
                  BigInt(row.previous_spend_minor) !== 0n

                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={name}
                    aria-pressed={active}
                    onClick={() => {
                      setSelected(row.payee_ref ?? '')
                    }}
                    className={cn(
                      '-mx-2 block w-[calc(100%+1rem)] rounded-md px-2 py-2 text-left transition-colors hover:bg-surface-raised/40',
                      active && 'bg-primary-soft',
                    )}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-0.5">
                        <Text as="p" tone="body" className="truncate text-sm">
                          {name}
                        </Text>
                        <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
                          {t('analytics.report.entries', { count: row.spend_entries })} ·{' '}
                          {t('analytics.merchants.averageShort', {
                            value: displayMinor(row.average_spend_minor, scale),
                          })}
                        </Text>
                      </div>
                      <div className="shrink-0 text-right">
                        <Text as="p" tone="figure" className="text-text text-xs">
                          {displayMinor(row.spend_minor, scale)}
                        </Text>
                        {compare && hasPrior ? (
                          <Text
                            as="p"
                            tone="caption"
                            className={cn(
                              'text-[0.6875rem]',
                              !hasPrevious
                                ? 'text-accent'
                                : rowShare !== null && rowShare <= 0
                                  ? 'text-success'
                                  : 'text-danger',
                            )}
                          >
                            {!hasPrevious
                              ? t('analytics.new')
                              : rowShare === null
                                ? t('analytics.noPrior')
                                : percentLabel(rowShare)}
                          </Text>
                        ) : null}
                      </div>
                    </div>
                  </button>
                )
              })}
              {rest > 0 ? (
                <Text as="p" tone="caption" className="text-text-faint pt-1">
                  {t('analytics.brief.more', { count: rest })}
                </Text>
              ) : null}
            </div>
          )}
        </Panel>

        <Panel gap="4" pad="md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <Text as="p" tone="section">
                {t('analytics.merchants.categories')}
              </Text>
              <Text as="p" tone="body" className="truncate text-sm">
                {selectedRef === '' ? (
                  t('analytics.merchants.noPayee')
                ) : selectedRow?.payee_name?.trim() ? (
                  <Anchor {...deeplink.payee(selectedRef)}>{selectedRow.payee_name.trim()}</Anchor>
                ) : (
                  t('analytics.merchants.noPayee')
                )}
              </Text>
            </div>
            {selectedRef === '' ? null : (
              <Anchor
                {...deeplink.payeeAnalytics(selectedRef)}
                className="inline-flex shrink-0 items-center gap-1 text-xs"
              >
                {t('analytics.report.open')}
                <ArrowRight className="size-3" aria-hidden="true" strokeWidth={2} />
              </Anchor>
            )}
          </div>

          {selectedRef === '' ? (
            <Text as="p" tone="muted">
              {t('analytics.merchants.categoriesEmpty')}
            </Text>
          ) : detail.data === undefined ? (
            <Text as="p" tone="muted">
              {detail.error === null ? t('analytics.reading') : apiError(detail.error)}
            </Text>
          ) : (
            <CategoryBars rows={detailRows} scale={scale} tone="spend" total={detailTotal} />
          )}
        </Panel>
      </div>
    </>
  )
}
