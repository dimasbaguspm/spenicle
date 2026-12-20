import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Dashboard } from '@/shared/api/types'
import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

/** The tightest budget of the month, on the dashboard when the instance has at least one. */
export function BudgetDashboardTile({
  budget,
  figure,
  hidden = false,
}: {
  budget: Dashboard
  figure: (minor: string) => string
  hidden?: boolean | undefined
}) {
  const { t } = useTranslation()

  if (
    budget.budget_account_ref === undefined ||
    budget.budget_account_name === undefined ||
    budget.budget_left_minor === undefined ||
    budget.budget_pct === undefined
  ) {
    return null
  }

  const over = BigInt(budget.budget_left_minor) < 0n
  const width = Math.min(100, Math.max(0, budget.budget_pct))

  return (
    <Panel pad="none" className="min-w-0 p-4 sm:p-6">
      <Link
        to="/manage/categories/$ref"
        params={{ ref: budget.budget_account_ref }}
        className="group block space-y-3"
      >
        <span className="flex items-baseline justify-between gap-4">
          <span className="min-w-0 space-y-1">
            <Text as="span" tone="section" className="block">
              {t('budget.dashboard.caption', { name: budget.budget_account_name })}
            </Text>
            <Text
              as="span"
              tone="figure"
              className={cn(
                'block text-xl leading-snug break-words sm:text-2xl',
                over ? 'text-danger' : 'text-text',
              )}
            >
              <BalanceValue value={figure(budget.budget_left_minor)} hidden={hidden} />
            </Text>
            <Text as="span" tone="muted" className="block">
              {t('budget.dashboard.left')}
            </Text>
          </span>
          <ArrowRight
            className="text-text-faint group-hover:text-accent size-4 shrink-0"
            aria-hidden="true"
          />
        </span>

        <span className="flex items-center gap-3">
          <span className="bg-surface-sunken block h-1.5 min-w-0 flex-1 overflow-hidden rounded-full">
            <span
              className={cn('block h-full rounded-full', over ? 'bg-danger' : 'bg-primary')}
              style={{ width: `${String(width)}%` }}
            />
          </span>
          <Text as="span" tone="caption" className="text-text-faint w-10 text-right tabular-nums">
            {budget.budget_pct}%
          </Text>
        </span>
      </Link>
    </Panel>
  )
}
