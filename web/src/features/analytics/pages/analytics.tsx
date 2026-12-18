import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'

import { AccountsReport } from '../components/accounts-report'
import { AnalyticsToolbar } from '../components/analytics-toolbar'
import { CashFlowReport } from '../components/cashflow-report'
import { CategoryReport } from '../components/category-report'
import { HabitsReport } from '../components/habits-report'
import { MerchantsReport } from '../components/merchants-report'
import { OverviewReport } from '../components/overview-report'
import { ReportTabs } from '../components/report-tabs'
import { useAnalyticsCopy } from '../copy'
import { analyticsQuery, type AnalyticsReport, type AnalyticsSearch } from '../model/filters'

/**
 * The analytics workspace: one shared scope across seven report families. The toolbar owns the
 * window, comparison and entry filters; the tabs switch the question; every report reads the same
 * filtered entries and excludes reversals by construction.
 */
export function AnalyticsPage() {
  const { t } = useTranslation()
  const search = useSearch({ from: '/analytics' })
  const navigate = useNavigate({ from: '/analytics' })
  const copy = useAnalyticsCopy(t('analytics.title'))
  const query = analyticsQuery(search)
  const report = search.report ?? 'overview'

  const apply = (next: AnalyticsSearch) => {
    void navigate({ to: '/analytics', search: next })
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader {...copy} />

      <AnalyticsToolbar value={search} onChange={apply} compareDisabled={report === 'habits'} />

      <ReportTabs
        value={report}
        onChange={(next: AnalyticsReport) => {
          apply({ ...search, report: next })
        }}
      />

      <div className="space-y-6">
        {report === 'overview' ? <OverviewReport query={query} /> : null}
        {report === 'cashflow' ? <CashFlowReport query={query} /> : null}
        {report === 'spending' ? (
          <CategoryReport key="spending" query={query} kind="expense" />
        ) : null}
        {report === 'income' ? <CategoryReport key="income" query={query} kind="income" /> : null}
        {report === 'payees' ? <MerchantsReport query={query} /> : null}
        {report === 'accounts' ? <AccountsReport query={query} /> : null}
        {report === 'habits' ? <HabitsReport query={query} /> : null}
      </div>
    </div>
  )
}
