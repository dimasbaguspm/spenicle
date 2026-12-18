import { Archive, ArchiveRestore, ChartLine, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { DetailHeading } from '@/shared/ui/primitives/detail-heading'
import { deeplink } from '@/shared/lib/deeplink'

/** The account's own figure and its three ways on: analytics, edit, and archive-or-restore. */
export function AccountHeadingActions({
  accountRef,
  eyebrow,
  figure,
  figureAction,
  summary,
  archived,
  pending,
  onArchive,
}: {
  accountRef: string
  eyebrow: string
  figure: ReactNode
  figureAction?: ReactNode | undefined
  summary?: ReactNode | undefined
  archived: boolean
  pending: boolean
  onArchive: (archived: boolean) => void
}) {
  const { t } = useTranslation()

  return (
    <DetailHeading
      eyebrow={eyebrow}
      figure={figure}
      figureAction={figureAction}
      summary={summary}
      actions={[
        {
          key: 'analytics',
          label: t('nav.analytics'),
          icon: ChartLine,
          ...deeplink.accountAnalytics(accountRef),
        },
        { key: 'edit', label: t('common.edit'), icon: Pencil, ...deeplink.accountEdit(accountRef) },
        {
          key: 'archive',
          label: t(archived ? 'common.restore' : 'common.archive'),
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
