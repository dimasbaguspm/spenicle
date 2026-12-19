import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'

import type { AccountIndex } from '@/shared/lib/account'

import type { EntryLineRow } from '../model/row'
import { AccountGlyph } from './entry-glyph'

export function EntrySplitLines({
  lines,
  accounts,
}: {
  lines: readonly EntryLineRow[]
  accounts: AccountIndex
}) {
  const { t } = useTranslation()

  return (
    <div className="border-border/70 ml-8 border-l pb-1.5">
      <Text
        as="p"
        className="text-text-faint px-4 pt-1 pb-0.5 text-[0.5625rem] tracking-[0.16em] uppercase"
      >
        {t('entry.register.splitInto', { count: lines.length })}
      </Text>
      <ul>
        {lines.map((line) => (
          <li key={line.ref}>
            <Link
              {...deeplink.category(line.ref)}
              className="hover:bg-surface-raised/60 flex items-center gap-3 py-1.5 pr-4 pl-4 text-[0.8125rem] transition-colors sm:pr-6"
            >
              <AccountGlyph account={accounts.get(line.ref)} size="xs" />
              <span className="text-text-muted min-w-0 flex-1 truncate">{line.name}</span>
              <span className="text-text-faint hidden w-10 shrink-0 text-right text-[0.6875rem] tabular-nums sm:inline">
                {line.share}%
              </span>
              <span
                className={cn(
                  'w-28 shrink-0 text-right tabular-nums',
                  line.outgoing ? 'text-text-muted' : 'text-success',
                )}
              >
                {line.outgoing ? '−' : '+'}
                {line.amount}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
