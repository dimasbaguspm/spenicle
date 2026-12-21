import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useMeta } from '@/shared/hooks/use-meta'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { cn } from '@/shared/lib/cn'

import { AccountsReport } from './accounts-report'
import { CashFlowReport } from './cashflow-report'
import { CategoryReport } from './category-report'
import { EntityTabs, entityTabsFor, type EntityTabId } from './entity-tabs'
import { EntityToolbar, entityMonths, type EntityRange } from './entity-toolbar'
import { HabitsReport } from './habits-report'
import { MerchantsReport } from './merchants-report'
import { OverviewReport } from './overview-report'
import { useEntityAnalyticsCopy, useScopeWords, type AnalyticsScope } from '../copy'
import type { AnalyticsQuery } from '../model/filters'
import { monthsBack } from '../model/series'

export type { AnalyticsScope, EntityRange }

function entityQuery(
  scope: AnalyticsScope,
  ref: string,
  from: string,
  to: string,
  compare: boolean,
): AnalyticsQuery {
  const query: AnalyticsQuery = { from, to }

  if (scope === 'account') {
    query.account_ref = ref
  } else if (scope === 'category') {
    query.category_ref = ref
  } else {
    query.payee_ref = ref
  }

  if (compare) {
    query.compare = 'previous'
  }

  return query
}

function EntityReportBody({ tab, query }: { tab: EntityTabId; query: AnalyticsQuery }) {
  switch (tab) {
    case 'cashflow':
      return <CashFlowReport query={query} />
    case 'spending':
      return <CategoryReport key="spending" query={query} kind="expense" />
    case 'income':
      return <CategoryReport key="income" query={query} kind="income" />
    case 'payees':
      return <MerchantsReport query={query} />
    case 'accounts':
      return <AccountsReport query={query} />
    case 'habits':
      return <HabitsReport query={query} />
    default:
      return <OverviewReport query={query} />
  }
}

/**
 * One payee, account or category, read through the same report family as the whole ledger but
 * fixed to this entity: each tab is a different question with its own charts, and the range and
 * compare controls stay constant across every view.
 */
export function EntityAnalytics({
  scope,
  entityRef,
  range,
  compare,
  onRange,
  onCompare,
}: {
  scope: AnalyticsScope
  entityRef: string
  range: EntityRange
  compare: boolean
  onRange: (next: EntityRange) => void
  onCompare: (next: boolean) => void
}) {
  const { t } = useTranslation()
  const meta = useMeta()
  const words = useScopeWords(scope)
  const [tab, setTab] = useState<EntityTabId>('overview')
  const { from, to } = monthsBack(entityMonths(range))

  const account = meta.data?.accounts.find((row) => row.ref === entityRef)
  const payee = meta.data?.payees.find((row) => row.ref === entityRef)
  const categoryKind: 'expense' | 'income' = account?.kind === 'income' ? 'income' : 'expense'
  const name = (scope === 'payee' ? payee?.name : account?.name) ?? words.title
  const copy = useEntityAnalyticsCopy(scope, name, entityRef)
  const tabs = entityTabsFor(scope, categoryKind)
  const activeTab = tabs.some((item) => item.id === tab) ? tab : 'overview'
  const query = entityQuery(scope, entityRef, from, to, compare)

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            to={words.back}
            params={{ ref: entityRef }}
            className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
            {words.backLabel}
          </Link>
        }
      />

      <EntityToolbar
        range={range}
        compare={compare}
        from={from}
        to={to}
        compareDisabled={activeTab === 'habits'}
        onRange={onRange}
        onCompare={onCompare}
      />

      <EntityTabs
        tabs={tabs}
        value={activeTab}
        label={t('analytics.entity.tabsLabel')}
        onChange={setTab}
      />

      <div className="space-y-6">
        <EntityReportBody tab={activeTab} query={query} />
      </div>
    </div>
  )
}
