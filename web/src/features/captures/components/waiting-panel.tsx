import { Link } from '@tanstack/react-router'
import { ArrowRight, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Panel } from '@/shared/ui/primitives/panel'
import { Skeleton } from '@/shared/ui/primitives/skeleton'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'

import { CaptureKindIcon } from './kind-icon'
import type { CaptureRow } from '../model/row'
import { CaptureStatusChip } from './status-chip'

/** The dashboard's shortcut into the review desk: what is waiting, three at most, one click each. */
export function WaitingCapturesPanel({
  rows,
  loading,
}: {
  rows: readonly CaptureRow[]
  loading: boolean
}) {
  const { t } = useTranslation()

  return (
    <Panel pad="none" className="min-w-0 p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Text as="p" tone="section">
            {t('dashboard.waiting')}
          </Text>
          {rows.length > 0 ? (
            <Text as="p" tone="title" className="text-lg leading-snug sm:text-xl">
              {t('dashboard.waitingTitle')}
            </Text>
          ) : (
            <Text as="p" tone="muted">
              {t('dashboard.nothingWaiting')}
            </Text>
          )}
        </div>

        <Link
          {...deeplink.captures()}
          className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }), 'shrink-0')}
        >
          {t('dashboard.openQueue')}
          <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
        </Link>
      </div>

      {loading ? (
        <div className="mt-4 space-y-3 border-t pt-4" aria-hidden="true">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-2/5" />
              <Skeleton className="h-2.5 w-1/4" />
            </div>
          </div>
        </div>
      ) : rows.length > 0 ? (
        <List variant="divided" className="border-border mt-4 border-t">
          {rows.map((row) => (
            <ListItem key={row.ref}>
              <Link
                to="/manage/captures/$ref"
                params={{ ref: row.ref }}
                className="hover:bg-surface-raised/40 -mx-2 flex items-center gap-3 rounded px-2 py-3 transition-colors"
              >
                <CaptureKindIcon kind={row.kindKey} />
                <span className="min-w-0 flex-1">
                  <span className="text-text block truncate text-sm font-medium">{row.title}</span>
                  <span className="text-text-faint block truncate text-[0.6875rem] uppercase tracking-[0.08em]">
                    {row.kindLabel} · {row.when}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {row.figure === '' ? null : (
                    <span className="text-text font-mono text-xs whitespace-nowrap">
                      {row.figure}
                    </span>
                  )}
                  <CaptureStatusChip label={row.status.label} tone={row.status.tone} />
                </span>
              </Link>
            </ListItem>
          ))}
        </List>
      ) : (
        <div className="border-border mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <Text as="p" tone="caption" className="text-text-muted">
            {t('dashboard.nothingWaitingBody')}
          </Text>
          <Link
            {...deeplink.newCapture()}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('dashboard.newCapture')}
          </Link>
        </div>
      )}
    </Panel>
  )
}
