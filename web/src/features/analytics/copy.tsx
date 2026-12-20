import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { deeplink } from '@/shared/lib/deeplink'
import { tours } from '@/shared/lib/tour'

/** The landing screen: the month, the year beside it, and the newest rows. */
export function useDashboardCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.dashboard,
    items: [{ label: t('dashboard.crumb') }],
    title: t('dashboard.title'),
    subtitle: t('dashboard.subtitle'),
    action: (
      <Link
        {...deeplink.newEntry('manual')}
        className={buttonStyles({ tone: 'quiet', size: 'sm' })}
      >
        <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
        {t('dashboard.newEntry')}
      </Link>
    ),
  }
}

/** Analytics: the window names the page, the range picker is the route's own control. */
export function useAnalyticsCopy(title: string) {
  const { t } = useTranslation()

  return {
    tour: tours.analytics,
    items: [{ label: t('analytics.crumb') }],
    title,
    subtitle: t('analytics.subtitle'),
  }
}

/** The trail and the words each analytics scope carries: a payee, an account, a category. */
export type AnalyticsScope = 'payee' | 'account' | 'category'

type ScopeKey = 'Payee' | 'Account' | 'Category'

const scopeKeys: Record<
  AnalyticsScope,
  {
    title: `analytics.entity.crumb${ScopeKey}`
    backLabel: `analytics.entity.back${ScopeKey}`
    back: '/manage/payees/$ref' | '/manage/accounts/$ref' | '/manage/categories/$ref'
    crumbTo: '/manage/payees' | '/manage/accounts' | '/manage/categories'
  }
> = {
  payee: {
    title: 'analytics.entity.crumbPayee',
    backLabel: 'analytics.entity.backPayee',
    back: '/manage/payees/$ref',
    crumbTo: '/manage/payees',
  },
  account: {
    title: 'analytics.entity.crumbAccount',
    backLabel: 'analytics.entity.backAccount',
    back: '/manage/accounts/$ref',
    crumbTo: '/manage/accounts',
  },
  category: {
    title: 'analytics.entity.crumbCategory',
    backLabel: 'analytics.entity.backCategory',
    back: '/manage/categories/$ref',
    crumbTo: '/manage/categories',
  },
}

/** One entity's analytics: its own months, both directions, and what changed. */
export function useEntityAnalyticsCopy(scope: AnalyticsScope, name: string, ref: string) {
  const { t } = useTranslation()
  const keys = scopeKeys[scope]
  const own =
    scope === 'payee'
      ? t('payee.crumb')
      : scope === 'account'
        ? t('account.accounts')
        : t('account.categories')
  const subtitle =
    scope === 'payee'
      ? t('analytics.entity.subtitlePayee')
      : scope === 'account'
        ? t('analytics.entity.subtitleAccount')
        : t('analytics.entity.subtitleCategory')

  return {
    items: [
      { label: t('manage.crumb'), to: '/manage' },
      { label: own, to: keys.crumbTo },
      { label: name, to: keys.back.replace('$ref', ref) },
      { label: t('analytics.crumb') },
    ],
    title: name,
    subtitle,
  }
}

/** The scope's own title and the way back to the row, for a screen that needs them apart. */
export function useScopeWords(scope: AnalyticsScope) {
  const { t } = useTranslation()
  const keys = scopeKeys[scope]
  const own =
    scope === 'payee'
      ? t('payee.crumb')
      : scope === 'account'
        ? t('account.accounts')
        : t('account.categories')

  return {
    title: t(keys.title),
    crumb: { label: own, to: keys.crumbTo },
    back: keys.back,
    backLabel: t(keys.backLabel),
  }
}
