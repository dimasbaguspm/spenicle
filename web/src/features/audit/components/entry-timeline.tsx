import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { deeplink } from '@/shared/lib/deeplink'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'

import type { TimelineRow } from '../model/row'

/**
 * One row's life, newest first: a dot and the thing that happened on the left, who and when on
 * the right, and a way through to the other entry when the line is a reversal.
 */
export function EntryTimeline({ rows }: { rows: readonly TimelineRow[] }) {
  const { t } = useTranslation()
  if (rows.length === 0) {
    return (
      <Text as="p" tone="muted" className="p-5 sm:p-6">
        {t('credential.noHistory')}
      </Text>
    )
  }

  return (
    <List as="ol" className="p-5 sm:p-6">
      {rows.map((row, index) => (
        <ListItem key={row.ref} className="relative flex gap-3 pb-4 last:pb-0">
          <span className="relative flex w-2 shrink-0 justify-center">
            <span className="bg-accent absolute top-1.5 size-1.5 rounded-full" aria-hidden="true" />
            {index === rows.length - 1 ? null : (
              <span className="bg-border absolute top-3.5 bottom-[-1rem] w-px" aria-hidden="true" />
            )}
          </span>

          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-4">
            <span className="min-w-0 space-y-0.5">
              <Text as="span" tone="body" className="block">
                {row.label}
              </Text>
              {row.detail === undefined ? null : row.related === undefined ? (
                <Text as="span" tone="code" className="text-text-muted block">
                  {row.detail}
                </Text>
              ) : (
                <Link
                  {...deeplink.entry(row.related)}
                  className="text-text-muted hover:text-accent block font-mono text-[0.8125rem] tracking-tight underline-offset-4 hover:underline"
                >
                  {row.detail}
                </Link>
              )}
            </span>

            <span className="text-text-faint shrink-0 text-right text-xs">
              {row.actor}
              <span className="block font-mono tabular-nums">{row.when}</span>
            </span>
          </div>
        </ListItem>
      ))}
    </List>
  )
}
