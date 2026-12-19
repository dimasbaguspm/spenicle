import { Link } from '@tanstack/react-router'

import type { Entry, Payee } from '@/shared/api/types'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import type { MoneyScale } from '@/shared/lib/money'
import type { AccountIndex } from '@/shared/lib/account'

import { EntryAmount } from './entry-amount'
import { EntryGlyph } from './entry-glyph'
import { entryRow } from '../model/row'
import { payeeIndex } from '../model/entry-appearance'

/** The same row, squeezed: the landing screen shows the day, the label and the figure only. */
export function EntryTicker({
  entries,
  accounts,
  payees,
  scale,
  hidden = false,
}: {
  entries: readonly Entry[]
  accounts: AccountIndex
  payees?: readonly Payee[] | undefined
  scale: MoneyScale
  hidden?: boolean | undefined
}) {
  const rows = entries.map((entry) => ({ entry, row: entryRow(entry, accounts, scale) }))
  const payeesByRef = payeeIndex(payees ?? [])

  return (
    <List variant="divided">
      {rows.map(({ entry, row }) => (
        <ListItem key={row.ref}>
          <Link
            {...deeplink.entry(row.ref)}
            className="hover:bg-surface-raised/60 flex items-center gap-3 px-4 py-2.5 text-sm transition-colors sm:gap-4 sm:px-6 sm:py-3"
          >
            <Text as="span" tone="figure" className="text-text-muted w-14 shrink-0 text-xs sm:w-16">
              {row.day}
            </Text>
            <span className="text-text flex min-w-0 flex-1 items-center gap-1.5">
              <EntryGlyph entry={entry} accounts={accounts} payees={payeesByRef} />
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
