import { Link, useParams } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Budget, BudgetMonth } from '@/shared/api/types'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { Anchor } from '@/shared/ui/primitives/anchor'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Fact, Facts } from '@/shared/ui/primitives/facts'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { useBudgetDetailCopy } from '../copy'
import { useBudget, usePatchBudget } from '../queries'

/** One monthly limit, this month's numbers, and the trailing history it was derived from. */
export function BudgetDetailPage() {
  const { ref } = useParams({ from: '/manage/budgets/$ref' })
  const { t } = useTranslation()
  const apiError = useApiError()
  const detail = useBudget(ref, 12)
  const patch = usePatchBudget()
  const money = useMoney()
  const budget = detail.data?.budget
  const copy = useBudgetDetailCopy(budget?.account_name ?? t('budget.crumb'))

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          budget === undefined || budget.archived ? undefined : (
            <div className="flex items-center gap-2">
              <Button
                tone="quiet"
                size="sm"
                loading={patch.isPending}
                onClick={() => {
                  patch.mutate({ ref, body: { archived: true } })
                }}
              >
                {t('budget.detail.archive')}
              </Button>
              <Link
                to="/manage/budgets/$ref/edit"
                params={{ ref }}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                <Pencil className="size-3.5" aria-hidden="true" strokeWidth={2} />
                {t('budget.edit')}
              </Link>
            </div>
          )
        }
      />

      {detail.isPending ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {t('common.loading')}
            </Text>
          </PanelBody>
        </Panel>
      ) : detail.error !== null || budget === undefined ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {detail.error === null ? t('budget.detail.missing') : apiError(detail.error)}
            </Text>
          </PanelBody>
        </Panel>
      ) : (
        <>
          <BudgetSummary budget={budget} figure={money.figure} />
          <BudgetHistory history={detail.data?.history ?? []} figure={money.figure} />
        </>
      )}
    </div>
  )
}

function BudgetSummary({ budget, figure }: { budget: Budget; figure: (minor: string) => string }) {
  const { t } = useTranslation()
  const over = BigInt(budget.left_minor) < 0n
  const width = Math.min(100, Math.max(0, budget.pct))

  return (
    <Panel>
      <PanelBody gap="4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="space-y-1">
            <Text as="p" tone="section">
              {t('budget.detail.period', {
                period: formatDate(budget.period_from, DateFormat.MonthLong),
              })}
            </Text>
            <Text
              as="p"
              tone="figure"
              className={cn('text-2xl', over ? 'text-danger' : 'text-text')}
            >
              {t('budget.list.leftOf', {
                left: figure(budget.left_minor),
                budgeted: figure(budget.budgeted_minor),
              })}
            </Text>
          </div>
          <Text as="p" tone="caption" className="text-text-faint">
            {budget.archived ? t('status.archived') : t('status.active')}
          </Text>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-surface-sunken h-2 min-w-0 flex-1 overflow-hidden rounded-full">
            <div
              className={cn('h-full rounded-full', over ? 'bg-danger' : 'bg-primary')}
              style={{ width: `${String(width)}%` }}
            />
          </div>
          <Text as="span" tone="caption" className="w-12 text-right tabular-nums">
            {budget.pct}%
          </Text>
        </div>

        <Facts className="border-border grid gap-3 border-t pt-4 sm:grid-cols-2">
          <Fact label={t('budget.detail.budgeted')} value={figure(budget.budgeted_minor)} mono />
          <Fact label={t('budget.detail.spent')} value={figure(budget.spent_minor)} mono />
          <Fact label={t('budget.detail.left')} value={figure(budget.left_minor)} mono />
          <Fact label={t('budget.detail.category')}>
            <Anchor {...deeplink.category(budget.account_ref)}>{budget.account_name}</Anchor>
          </Fact>
          <Fact
            label={t('budget.detail.startsOn')}
            value={formatDate(budget.starts_on, DateFormat.Day)}
          />
          <Fact
            label={t('budget.detail.created')}
            value={formatDate(budget.created_at, DateFormat.Timestamp)}
          />
        </Facts>
      </PanelBody>
    </Panel>
  )
}

function BudgetHistory({
  history,
  figure,
}: {
  history: readonly BudgetMonth[]
  figure: (minor: string) => string
}) {
  const { t } = useTranslation()

  return (
    <Panel>
      <PanelBody gap="3">
        <Text as="p" tone="section">
          {t('budget.detail.history')}
        </Text>
        {history.length === 0 ? (
          <Text as="p" tone="muted">
            {t('budget.detail.historyEmpty')}
          </Text>
        ) : (
          <div className="divide-border divide-y">
            {history.map((month) => (
              <div
                key={month.period_from}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0"
              >
                <Text as="span" tone="body" className="min-w-0">
                  {formatDate(month.period_from, DateFormat.MonthLong)}
                </Text>
                <Text as="span" tone="figure" className="text-text-muted">
                  {t('budget.detail.historyLine', {
                    spent: figure(month.spent_minor),
                    budgeted: figure(month.budgeted_minor),
                    left: figure(month.left_minor),
                  })}
                </Text>
              </div>
            ))}
          </div>
        )}
      </PanelBody>
    </Panel>
  )
}
