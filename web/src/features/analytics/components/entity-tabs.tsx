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

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import type { AnalyticsScope } from '../copy'

export type EntityTabId =
  | 'overview'
  | 'cashflow'
  | 'spending'
  | 'income'
  | 'payees'
  | 'accounts'
  | 'habits'

type LabelKey =
  | 'analytics.tabs.overview'
  | 'analytics.tabs.cashflow'
  | 'analytics.tabs.spending'
  | 'analytics.tabs.income'
  | 'analytics.tabs.payees'
  | 'analytics.entity.tabs.balance'
  | 'analytics.tabs.habits'

type HintKey =
  | 'analytics.entity.hints.overview'
  | 'analytics.entity.hints.cashflow'
  | 'analytics.entity.hints.spending'
  | 'analytics.entity.hints.income'
  | 'analytics.entity.hints.payees'
  | 'analytics.entity.hints.accounts'
  | 'analytics.entity.hints.habits'

export type EntityTab = {
  id: EntityTabId
  labelKey: LabelKey
  hintKey: HintKey
  Icon: LucideIcon
}

const definitions: Record<EntityTabId, EntityTab> = {
  overview: {
    id: 'overview',
    labelKey: 'analytics.tabs.overview',
    hintKey: 'analytics.entity.hints.overview',
    Icon: LayoutDashboard,
  },
  cashflow: {
    id: 'cashflow',
    labelKey: 'analytics.tabs.cashflow',
    hintKey: 'analytics.entity.hints.cashflow',
    Icon: ArrowLeftRight,
  },
  spending: {
    id: 'spending',
    labelKey: 'analytics.tabs.spending',
    hintKey: 'analytics.entity.hints.spending',
    Icon: ShoppingBag,
  },
  income: {
    id: 'income',
    labelKey: 'analytics.tabs.income',
    hintKey: 'analytics.entity.hints.income',
    Icon: TrendingUp,
  },
  payees: {
    id: 'payees',
    labelKey: 'analytics.tabs.payees',
    hintKey: 'analytics.entity.hints.payees',
    Icon: Store,
  },
  accounts: {
    id: 'accounts',
    labelKey: 'analytics.entity.tabs.balance',
    hintKey: 'analytics.entity.hints.accounts',
    Icon: Landmark,
  },
  habits: {
    id: 'habits',
    labelKey: 'analytics.tabs.habits',
    hintKey: 'analytics.entity.hints.habits',
    Icon: Repeat,
  },
}

export function entityTabsFor(
  scope: AnalyticsScope,
  categoryKind: 'expense' | 'income',
): EntityTab[] {
  if (scope === 'payee') {
    return [
      definitions.overview,
      definitions.cashflow,
      definitions.spending,
      definitions.income,
      definitions.habits,
    ]
  }

  if (scope === 'account') {
    return [
      definitions.overview,
      definitions.cashflow,
      definitions.spending,
      definitions.income,
      definitions.payees,
      definitions.accounts,
      definitions.habits,
    ]
  }

  return [
    definitions.overview,
    definitions.cashflow,
    categoryKind === 'income' ? definitions.income : definitions.spending,
    definitions.payees,
    definitions.habits,
  ]
}

/** The entity's own report catalog, with the active view's purpose spelled out underneath. */
export function EntityTabs({
  tabs,
  value,
  label,
  onChange,
}: {
  tabs: readonly EntityTab[]
  value: EntityTabId
  label: string
  onChange: (next: EntityTabId) => void
}) {
  const { t } = useTranslation()
  const active = tabs.find((tab) => tab.id === value) ?? tabs[0]

  return (
    <div className="space-y-2">
      <nav
        aria-label={label}
        className="tab-strip -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
      >
        {tabs.map((tab) => {
          const selected = tab.id === value

          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                onChange(tab.id)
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
              {t(tab.labelKey)}
            </button>
          )
        })}
      </nav>
      {active === undefined ? null : (
        <Text as="p" tone="caption" className="text-text-faint">
          {t(active.hintKey)}
        </Text>
      )}
    </div>
  )
}
