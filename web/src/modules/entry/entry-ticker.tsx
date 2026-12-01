import { Link } from '@tanstack/react-router'

import type { Entry } from '@/api/types'
import { Icon } from '@/components/primitives/icon'
import { List, ListItem } from '@/components/primitives/list'
import { Text } from '@/components/primitives/text'
import { deeplink } from '@/lib/deeplink'
import type { MoneyScale } from '@/lib/money'
import { kindIcon, type AccountIndex } from '@/modules/account'

import { EntryAmount } from './entry-amount'
import { entryRow } from './row'

/** The same row, squeezed: the landing screen shows the day, the label and the figure only. */
export function EntryTicker({
  entries,
  accounts,
  scale,
}: {
  entries: readonly Entry[]
  accounts: AccountIndex
  scale: MoneyScale
}) {
  const rows = entries.map((entry) => entryRow(entry, accounts, scale))

  return (
    <List variant="divided">
      {rows.map((row) => (
        <ListItem key={row.ref}>
          <Link
            {...deeplink.entry(row.ref)}
            className="hover:bg-surface-raised/60 flex items-center gap-4 px-5 py-3 text-sm transition-colors sm:px-6"
          >
            <Text as="span" tone="figure" className="text-text-muted w-16 shrink-0 text-xs">
              {row.day}
            </Text>
            <span className="text-text flex min-w-0 flex-1 items-center gap-1.5">
              <Icon as={kindIcon(row.kind)} size="xs" variant="muted" />
              <span className="min-w-0 truncate">{row.title}</span>
            </span>
            <EntryAmount row={row} className="shrink-0 text-xs" />
          </Link>
        </ListItem>
      ))}
    </List>
  )
}
