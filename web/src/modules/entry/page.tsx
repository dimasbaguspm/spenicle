import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { deeplink } from '@/lib/deeplink'
import { tours } from '@/lib/tour'

/**
 * What the register says at the top of its screen: the trail, the name, one sentence and the one
 * action. A route places this; it never spells a heading of its own.
 */
export const ledgerPage = {
  tour: tours.ledger,
  items: [{ label: 'Ledger' }],
  title: 'Everything you logged',
  subtitle: 'Every entry, the newest day first. Narrow it with the rail.',
  action: (
    <Link {...deeplink.newEntry('manual')} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
      <Plus className="size-4" aria-hidden="true" strokeWidth={1.75} />
      New entry
    </Link>
  ),
} as const

/** The compose screen: one form, three intakes, no sentence needed. */
export const newEntryCopy = {
  items: [{ label: 'Ledger', to: '/ledger' }, { label: 'New entry' }] as const,
  title: 'Log something',
} as const

/** Editing an entry: a save either rewrites the row or corrects it, and the page says which. */
export function editEntryCopy(ref: string) {
  return {
    items: [
      { label: 'Ledger', to: '/ledger' },
      { label: 'Entry', to: `/ledger/${ref}` },
      { label: 'Edit' },
    ],
    title: 'Edit entry',
    subtitle:
      'A save that moves no money rewrites the row; one that moves it keeps both rows and takes the tick back.',
  }
}
