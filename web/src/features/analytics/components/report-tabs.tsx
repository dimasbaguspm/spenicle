import {
  ArrowLeftRight,
  Landmark,
  LayoutDashboard,
  Repeat,
  ShoppingBag,
  Store,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/shared/lib/cn'

import type { AnalyticsReport } from '../model/filters'

type TabKey =
  | 'analytics.tabs.overview'
  | 'analytics.tabs.cashflow'
  | 'analytics.tabs.spending'
  | 'analytics.tabs.income'
  | 'analytics.tabs.payees'
  | 'analytics.tabs.accounts'
  | 'analytics.tabs.habits'

const tabs: readonly { value: AnalyticsReport; key: TabKey; Icon: LucideIcon }[] = [
  { value: 'overview', key: 'analytics.tabs.overview', Icon: LayoutDashboard },
  { value: 'cashflow', key: 'analytics.tabs.cashflow', Icon: ArrowLeftRight },
  { value: 'spending', key: 'analytics.tabs.spending', Icon: ShoppingBag },
  { value: 'income', key: 'analytics.tabs.income', Icon: TrendingUp },
  { value: 'payees', key: 'analytics.tabs.payees', Icon: Store },
  { value: 'accounts', key: 'analytics.tabs.accounts', Icon: Landmark },
  { value: 'habits', key: 'analytics.tabs.habits', Icon: Repeat },
]

/** The report catalog: one scrollable strip, shared by desktop and phone. */
export function ReportTabs({
  value,
  onChange,
}: {
  value: AnalyticsReport
  onChange: (next: AnalyticsReport) => void
}) {
  const { t } = useTranslation()

  return (
    <nav
      aria-label={t('analytics.tabs.label')}
      className="tab-strip -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
    >
      {tabs.map((tab) => {
        const selected = tab.value === value

        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={selected}
            onClick={() => {
              onChange(tab.value)
            }}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:text-sm',
              selected
                ? 'border-accent/50 bg-primary-soft text-text'
                : 'text-text-muted hover:bg-surface-raised/50 hover:text-text border-transparent',
            )}
          >
            <tab.Icon
              className={cn('size-3.5 shrink-0', selected ? 'text-accent' : 'text-text-faint')}
              aria-hidden="true"
              strokeWidth={1.75}
            />
            {t(tab.key)}
          </button>
        )
      })}
    </nav>
  )
}
