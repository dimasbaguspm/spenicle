import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { deeplink } from '@/lib/deeplink'
import { tours } from '@/lib/tour'

/** What the recurring screens say at the top: the trail, the name and the one sentence. */
export const recurringCrumbs = [
  { label: 'Manage', to: '/manage' },
  { label: 'Recurring', to: '/manage/recurring' },
] as const

export const recurringPage = {
  tour: tours.recurring,
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Recurring' }] as const,
  title: 'What repeats',
  subtitle: 'A due rule queues a capture; approval is still yours.',
  action: (
    <Link {...deeplink.newRecurring()} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
      <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
      New schedule
    </Link>
  ),
}

export const newRecurringCopy = {
  items: [...recurringCrumbs, { label: 'New' }] as const,
  title: 'A schedule to add',
  subtitle: 'A due rule becomes a capture, never an entry.',
} as const

export const editRecurringCopy = {
  items: [...recurringCrumbs, { label: 'Edit' }] as const,
  title: 'Edit rule',
} as const

/** One rule: its payee names the page when the rule has one. */
export function recurringDetailCopy(title: string) {
  return {
    items: recurringCrumbs,
    title,
    subtitle: 'The schedule, and the two things you can do to it.',
  } as const
}
