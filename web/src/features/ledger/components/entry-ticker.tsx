import { Link } from '@tanstack/react-router'

import type { Entry } from '@/shared/api/types'
import { Icon } from '@/shared/ui/primitives/icon'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import type { MoneyScale } from '@/shared/lib/money'
import { kindIcon, type AccountIndex } from '@/shared/lib/account'

import { EntryAmount } from './entry-amount'
import { entryRow } from '../model/row'

/** The same row, squeezed: the landing screen shows the day, the label and the figure only. */
export function EntryTicker({
  entries,
  accounts,
  scale,
  hidden = false,
}: {
  entries: readonly Entry[]
  accounts: AccountIndex
  scale: MoneyScale
  hidden?: boolean | undefined
}) {
  const rows = entries.map((entry) => entryRow(entry, accounts, scale))

  return (
    <List variant="divided">
      {rows.map((row) => (
        <ListItem key={row.ref}>
          <Link
            {...deeplink.entry(row.ref)}
            className="hover:bg-surface-raised/60 flex items-center gap-3 px-4 py-2.5 text-sm transition-colors sm:gap-4 sm:px-6 sm:py-3"
          >
            <Text as="span" tone="figure" className="text-text-muted w-14 shrink-0 text-xs sm:w-16">
              {row.day}
            </Text>
            <span className="text-text flex min-w-0 flex-1 items-center gap-1.5">
              <Icon as={kindIcon(row.kind)} size="xs" variant="muted" />
              <span className="min-w-0 truncate text-[0.8125rem] sm:text-sm">{row.title}</span>
            </span>
            <EntryAmount
              row={row}
              className="shrink-0 text-[0.8125rem] sm:text-xs"
              hidden={hidden}
            />
          </Link>
        </ListItem>
      ))}
    </List>
  )
}
