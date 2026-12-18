import { Link } from '@tanstack/react-router'
import { Repeat } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'

import type { RecurringRow } from '../model/row'

/**
 * Every plan, one row each: who and what for, how often, when next, how much and whether it runs.
 * The row is the way in — pausing or correcting happens on the plan's own page.
 */
export function RecurringList({ rows }: { rows: readonly RecurringRow[] }) {
  const { t } = useTranslation()

  return (
    <>
      <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:grid sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7.5rem_8.5rem_6.5rem]">
        <span className="min-w-0">{t('recurring.list.ruleColumn')}</span>
        <span className="min-w-0">{t('recurring.form.cadence')}</span>
        <span>{t('recurring.list.nextDueColumn')}</span>
        <span className="text-right">{t('recurring.form.amount')}</span>
        <span>{t('recurring.list.stateColumn')}</span>
      </div>

      <List>
        {rows.map((row) => (
          <ListItem key={row.ref} className="border-border/70 border-t first:border-t-0">
            <Link
              {...deeplink.recur(row.ref)}
              className="hover:bg-surface-raised/60 grid min-w-0 gap-x-3 gap-y-1.5 px-4 py-4 text-sm transition-colors sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7.5rem_8.5rem_6.5rem] sm:items-center sm:px-6 sm:py-3"
            >
              <span className="min-w-0 space-y-0.5 sm:col-start-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-text truncate font-medium">{row.title}</span>
                  <span
                    className={cn(
                      'inline-block shrink-0 rounded-full border border-current px-2 py-0.5 text-[0.625rem] uppercase sm:hidden',
                      row.tone,
                    )}
                  >
                    {row.state}
                  </span>
                </span>
                <Text as="span" tone="caption" className="text-text-faint block truncate">
                  {row.caption}
                </Text>
              </span>

              <span className="text-text-muted flex min-w-0 items-center gap-1.5 text-xs sm:col-start-2">
                <Repeat
                  className="text-text-faint size-3.5 shrink-0"
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
                <span className="truncate">{row.schedule}</span>
              </span>

              <span className="flex items-baseline justify-between gap-2 sm:col-start-3 sm:block">
                <Text as="span" tone="caption" className="text-text-faint sm:hidden">
                  {t('recurring.list.nextDueColumn')}
                </Text>
                <Text as="span" tone="figure" className="text-text-muted text-xs">
                  {row.nextDue}
                </Text>
              </span>

              <span className="flex items-baseline justify-between gap-2 sm:col-start-4 sm:block sm:text-right">
                <Text as="span" tone="caption" className="text-text-faint sm:hidden">
                  {t('recurring.form.amount')}
                </Text>
                <Text
                  as="span"
                  tone="figure"
                  className="text-text text-sm font-medium whitespace-nowrap"
                >
                  {row.amount}
                </Text>
              </span>

              <span className="hidden sm:col-start-5 sm:flex">
                <span
                  className={cn(
                    'inline-block rounded-full border border-current px-2 py-0.5 text-[0.625rem] uppercase',
                    row.tone,
                  )}
                >
                  {row.state}
                </span>
              </span>
            </Link>
          </ListItem>
        ))}
      </List>
    </>
  )
}
