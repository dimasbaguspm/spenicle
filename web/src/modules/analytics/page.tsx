import { Plus } from 'lucide-react'
import { Link } from '@tanstack/react-router'

import { buttonStyles } from '@/components/primitives/button'
import { deeplink } from '@/lib/deeplink'
import { tours } from '@/lib/tour'

/** The landing screen: the month, the year beside it, and the newest rows. */
export const dashboardPage = {
  tour: tours.dashboard,
  items: [{ label: 'Overview' }] as const,
  title: 'Your month',
  subtitle: "This month's net, six months in cash, and the last few entries.",
  action: (
    <Link {...deeplink.newEntry('manual')} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
      <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
      New entry
    </Link>
  ),
}

/** Analytics: the window names the page, the range picker is the route's own control. */
export function analyticsCopy(title: string) {
  return {
    tour: tours.analytics,
    items: [{ label: 'Analytics' }] as const,
    title,
    subtitle: 'What came in, what went out, and who moved it.',
  }
}

/** The trail and the words each analytics scope carries: a payee, an account, a category. */
export type AnalyticsScope = 'payee' | 'account' | 'category'

export const scopeWords: Record<
  AnalyticsScope,
  {
    title: string
    crumb: { label: string; to: '/manage/payees' | '/manage/accounts' | '/manage/categories' }
    back: '/manage/payees/$ref' | '/manage/accounts/$ref' | '/manage/categories/$ref'
    backLabel: string
  }
> = {
  payee: {
    title: 'Payee',
    crumb: { label: 'Payees', to: '/manage/payees' },
    back: '/manage/payees/$ref',
    backLabel: 'Back to the payee',
  },
  account: {
    title: 'Account',
    crumb: { label: 'Accounts', to: '/manage/accounts' },
    back: '/manage/accounts/$ref',
    backLabel: 'Back to the account',
  },
  category: {
    title: 'Category',
    crumb: { label: 'Categories', to: '/manage/categories' },
    back: '/manage/categories/$ref',
    backLabel: 'Back to the category',
  },
}

/** One entity's analytics: its own months, both directions, and what changed. */
export function entityAnalyticsCopy(scope: AnalyticsScope, name: string) {
  const words = scopeWords[scope]

  return {
    items: [{ label: 'Manage', to: '/manage' }, words.crumb, { label: 'Analytics' }],
    title: name,
    subtitle: 'Its own months, both directions of the money, and what changed.',
  }
}
