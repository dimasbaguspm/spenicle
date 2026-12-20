import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Budget } from '@/shared/api/types'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { Text } from '@/shared/ui/primitives/text'
import { formatDate, DateFormat } from '@/shared/lib/date'
import { cn } from '@/shared/lib/cn'
import { useBudgetsCopy } from '../copy'
import { useBudgets } from '../queries'

/**
 * Every monthly limit for this month: what was set, what the ledger says was spent, and what is
 * left. Since is derived on read, a late entry or a correction moves these numbers with no refresh.
 */
export function BudgetsPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useBudgetsCopy()
  const money = useMoney()
  const budgets = useBudgets()
  const rows = budgets.data?.budgets ?? []
  const month = budgets.data?.month ?? ''

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            to="/manage/budgets/new"
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('budget.detail.newLabel')}
          </Link>
        }
      />

      {budgets.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(budgets.error)}
        </Text>
      )}

      {budgets.isPending ? (
        <Panel gap="3" pad="md">
          <SkeletonRows rows={3} />
        </Panel>
      ) : rows.length === 0 ? (
        <Panel gap="3" pad="md">
          <Text as="p" tone="muted">
            {t('budget.list.empty')}
          </Text>
          <Link
            to="/manage/budgets/new"
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('budget.detail.newLabel')}
          </Link>
        </Panel>
      ) : (
        <Panel>
          <div className="border-border divide-border flex items-baseline justify-between border-b px-4 py-3 sm:px-6">
            <Text as="p" tone="section">
              {t('budget.list.monthLabel', {
                month: formatDate(`${month}-01`, DateFormat.MonthLong),
              })}
            </Text>
          </div>
          <div className="divide-border divide-y">
            {rows.map((row) => (
              <BudgetRow key={row.ref} row={row} figure={money.figure} />
            ))}
          </div>
        </Panel>
      )}
    </div>
  )
}

function BudgetRow({ row, figure }: { row: Budget; figure: (minor: string) => string }) {
  const { t } = useTranslation()
  const over = BigInt(row.left_minor) < 0n
  const width = Math.min(100, Math.max(0, row.pct))

  return (
    <Link
      to="/manage/budgets/$ref"
      params={{ ref: row.ref }}
      className="hover:bg-surface-raised/50 block px-4 py-4 transition-colors sm:px-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Text as="span" tone="body" className="font-medium">
          {row.account_name}
        </Text>
        <Text as="span" tone="figure" className={cn(over ? 'text-danger' : 'text-text')}>
          {t('budget.list.leftOf', {
            left: figure(row.left_minor),
            budgeted: figure(row.budgeted_minor),
          })}
        </Text>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="bg-surface-sunken h-1.5 min-w-0 flex-1 overflow-hidden rounded-full">
          <div
            className={cn('h-full rounded-full', over ? 'bg-danger' : 'bg-primary')}
            style={{ width: `${String(width)}%` }}
          />
        </div>
        <Text as="span" tone="caption" className="text-text-faint w-10 text-right tabular-nums">
          {row.pct}%
        </Text>
      </div>

      <Text as="p" tone="caption" className="text-text-muted mt-1.5">
        {t('budget.list.spentLine', {
          spent: figure(row.spent_minor),
          period: formatDate(row.period_from, DateFormat.MonthLong),
        })}
      </Text>
    </Link>
  )
}
