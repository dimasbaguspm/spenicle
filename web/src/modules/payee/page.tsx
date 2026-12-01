import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { deeplink } from '@/lib/deeplink'
import { tours } from '@/lib/tour'

/** What every payee screen says at the top: the trail, the name and the one sentence. */
export const payeeCrumbs = [
  { label: 'Manage', to: '/manage' },
  { label: 'Payees', to: '/manage/payees' },
] as const

/** The list: every name, and the way into a new one. */
export const payeesPage = {
  tour: tours.payees,
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Payees' }] as const,
  title: 'Who you pay',
  subtitle: 'A name, and the account and category it defaults to.',
  action: (
    <Link {...deeplink.newPayee()} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
      <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
      New payee
    </Link>
  ),
}

/** One payee: the name it carries becomes the page's name. */
export function payeeDetailCopy(name: string) {
  return {
    tour: tours.payees,
    items: payeeCrumbs,
    title: name,
    subtitle: 'What this payee cost, and at which accounts.',
  } as const
}

export const newPayeeCopy = {
  items: [...payeeCrumbs, { label: 'New' }] as const,
  title: 'A payee to add',
  subtitle: 'A name, and the defaults it carries into an entry.',
} as const

/** Editing keeps the way back to the row it is editing. */
export function payeeEditCopy(name: string, ref: string) {
  return {
    items: [...payeeCrumbs, { label: name, to: `/manage/payees/${ref}` }, { label: 'Edit' }],
    title: 'Change this payee',
    subtitle: 'Its name, and where an entry should default to.',
  }
}
