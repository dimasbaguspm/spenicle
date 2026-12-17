import { Archive, ArchiveRestore, ChartLine, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'

import { DetailHeading } from '@/shared/ui/primitives/detail-heading'
import { deeplink } from '@/shared/lib/deeplink'

/** The account's own figure and its three ways on: analytics, edit, and archive-or-restore. */
export function AccountHeadingActions({
  accountRef,
  figure,
  caption,
  archived,
  pending,
  onArchive,
}: {
  accountRef: string
  figure: ReactNode
  caption: string
  archived: boolean
  pending: boolean
  onArchive: (archived: boolean) => void
}) {
  return (
    <DetailHeading
      figure={figure}
      caption={caption}
      actions={[
        {
          key: 'analytics',
          label: 'Analytics',
          icon: ChartLine,
          ...deeplink.accountAnalytics(accountRef),
        },
        { key: 'edit', label: 'Edit', icon: Pencil, ...deeplink.accountEdit(accountRef) },
        {
          key: 'archive',
          label: archived ? 'Restore' : 'Archive',
          icon: archived ? ArchiveRestore : Archive,
          pending,
          onSelect: () => {
            onArchive(!archived)
          },
        },
      ]}
    />
  )
}
