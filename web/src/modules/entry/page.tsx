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
