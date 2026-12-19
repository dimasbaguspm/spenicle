import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Anchor } from '@/shared/ui/primitives/anchor'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'
import { absent } from '@/shared/lib/text'

import type { StatementRow } from '../model/row'

/**
 * One statement, line by line, in the order the file listed them: the day, what it was, what the
 * upload made of it, and the two buttons that overrule it. A skipped row is a suggestion, not a
 * veto, which is why both buttons are always there while the draft is open.
 */
export function StatementTable({
  rows,
  open,
  onToggle,
}: {
  rows: readonly StatementRow[]
  open: boolean
  onToggle: (row: StatementRow) => void
}) {
  const { t } = useTranslation()

  return (
    <>
      <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:flex">
        <span className="w-24 shrink-0">{t('import.table.day')}</span>
        <span className="min-w-0 flex-1">{t('import.table.line')}</span>
        <span className="w-28 shrink-0 text-right">{t('import.table.amount')}</span>
        <span className="w-40 shrink-0" />
      </div>

      <List>
        {rows.map((row) => (
          <ListItem
            key={row.index}
            className="border-border/70 border-t px-4 py-3 text-sm first:border-t-0 sm:grid sm:grid-cols-[6rem_minmax(0,1fr)_7rem_10rem] sm:items-center sm:gap-3 sm:px-6"
          >
            <Text as="span" tone="figure" className="text-text-muted block text-xs">
              {row.day}
            </Text>

            <span className="min-w-0 space-y-0.5">
              <span className="text-text block truncate">{row.description}</span>
              <Text as="span" tone="caption" className="text-text-faint block">
                {row.category === absent ? (
                  t('import.table.noCategory')
                ) : row.categoryRef === undefined ? (
                  row.category
                ) : (
                  <Anchor {...deeplink.category(row.categoryRef)}>{row.category}</Anchor>
                )}
                {row.payee === undefined ? null : (
                  <>
                    {', '}
                    {row.payeeRef === undefined ? (
                      row.payee
                    ) : (
                      <Anchor {...deeplink.payee(row.payeeRef)}>{row.payee}</Anchor>
                    )}
                  </>
                )}
                {row.suggested ? t('import.table.suggested') : ''}
              </Text>
            </span>

            <Text
              as="span"
              tone="figure"
              className={cn(
                'mt-1 block text-right sm:mt-0',
                row.out ? 'text-text' : 'text-success',
              )}
            >
              {row.amount}
            </Text>

            <span className="mt-1 flex items-center justify-end gap-2 sm:mt-0">
              {row.clash === absent ? null : (
                <Text as="span" tone="caption" className="text-warning">
                  {row.clash}
                </Text>
              )}
              {row.clashRef === undefined ? null : (
                <Link
                  {...deeplink.entry(row.clashRef)}
                  className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                >
                  {t('entry.register.entry')}
                </Link>
              )}
              <span
                className={cn(
                  'inline-block rounded-full border border-current px-2 py-0.5 text-[0.6875rem] uppercase',
                  row.tone,
                )}
              >
                {row.status}
              </span>
              {open ? (
                <button
                  type="button"
                  className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                  onClick={() => {
                    onToggle(row)
                  }}
                >
                  {row.accepted ? t('import.table.skip') : t('import.table.accept')}
                </button>
              ) : null}
            </span>
          </ListItem>
        ))}
      </List>
    </>
  )
}
