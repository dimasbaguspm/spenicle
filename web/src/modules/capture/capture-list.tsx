import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { deeplink } from '@/lib/deeplink'

import { List, ListItem } from '@/components/primitives/list'
import { Text } from '@/components/primitives/text'

import type { CaptureRow } from './row'

/** four columns on a wide screen, two lines on a phone: the row order never changes */
const columns = 'sm:grid-cols-[10rem_minmax(0,1fr)_9rem_7rem]'

/**
 * The inbox as a table: what arrived, what the rail read from it, and where it stands. A row is one
 * link, so the whole line is the target and nothing inside it has to be aimed at.
 */
export function CaptureList({ rows }: { rows: readonly CaptureRow[] }) {
  const { t } = useTranslation()

  return (
    <div className="border-border/70 border-t">
      <div
        className={`text-text-muted hidden gap-4 px-1 py-2 text-[0.625rem] tracking-[0.14em] uppercase sm:grid ${columns}`}
      >
        <span>{t('capture.list.received')}</span>
        <span>{t('capture.list.whatArrived')}</span>
        <span className="text-right">{t('capture.list.read')}</span>
        <span className="text-right">{t('capture.list.status')}</span>
      </div>

      <List className="divide-border/70 divide-y">
        {rows.map((row) => (
          <ListItem key={row.ref}>
            <Link
              {...deeplink.capture(row.ref)}
              className={`hover:bg-surface-raised/40 grid gap-1 px-1 py-3 text-sm transition-colors sm:items-center sm:gap-4 ${columns}`}
            >
              <span className="order-2 flex items-baseline gap-2 sm:order-none">
                <Text as="span" tone="figure" className="text-text-muted text-xs">
                  {row.time}
                </Text>
                <span className="text-text-muted text-[0.625rem] tracking-[0.12em] uppercase">
                  {row.kind}
                </span>
              </span>

              <span className="order-1 min-w-0 sm:order-none">
                <span className="block truncate">{row.title}</span>
                {row.preview === '' ? null : (
                  <Text as="span" tone="caption" className="text-text-muted block truncate">
                    {row.preview}
                  </Text>
                )}
              </span>

              <Text as="span" tone="figure" className="text-text-muted text-right text-xs">
                {row.figure === '' ? t('capture.list.notRead') : row.figure}
              </Text>

              <span
                className={`justify-self-start text-[0.625rem] tracking-[0.12em] uppercase sm:justify-self-end ${row.statusTone}`}
              >
                {row.status}
              </span>
            </Link>
          </ListItem>
        ))}
      </List>
    </div>
  )
}
