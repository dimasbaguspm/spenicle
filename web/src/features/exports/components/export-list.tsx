import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'
import { absent } from '@/shared/lib/text'

import { exportRow, type ExportLike } from '../model/row'

/**
 * Every job this instance has queued, one line each: what it is, the window it covers, how big
 * the file came out, and the link that saves it.
 */
export function ExportList({
  jobs,
  onDownload,
}: {
  jobs: readonly ExportLike[]
  onDownload: (job: ExportLike) => void
}) {
  const { t } = useTranslation()

  return (
    <List variant="divided">
      {jobs.map((job) => {
        const row = exportRow(job, t)
        const caption = [row.window, row.size, row.when]
          .filter((part) => part !== absent)
          .join(' - ')

        return (
          <ListItem
            key={row.ref}
            className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6"
          >
            <span className="min-w-0 space-y-0.5">
              <Link
                {...deeplink.exportJob(row.ref)}
                className="text-text hover:text-accent block truncate text-sm underline-offset-4 hover:underline"
              >
                {row.label}
              </Link>
              <Text as="span" tone="caption" className="text-text-faint block">
                {caption}
              </Text>
              {row.error === undefined || row.error === '' ? null : (
                <Text as="span" tone="caption" className="text-danger block">
                  {row.error}
                </Text>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <span
                className={cn(
                  'inline-block rounded-full border border-current px-2 py-0.5 text-[0.6875rem] uppercase',
                  row.tone,
                )}
              >
                {row.status}
              </span>
              {row.downloadable ? (
                <button
                  type="button"
                  className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                  onClick={() => {
                    onDownload(job)
                  }}
                >
                  {t('common.download')}
                </button>
              ) : null}
            </span>
          </ListItem>
        )
      })}
    </List>
  )
}
