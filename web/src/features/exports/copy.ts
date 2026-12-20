import { useTranslation } from 'react-i18next'

import { tours } from '@/shared/lib/tour'

/** The trail every export screen carries. */
function useExportCrumbs() {
  const { t } = useTranslation()

  return [
    { label: t('manage.crumb'), to: '/manage' },
    { label: t('export.crumb'), to: '/manage/exports' },
  ]
}

/** The queue of files this instance has asked for. */
export function useExportsCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.exports,
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('export.crumb') }],
    title: t('export.list.title'),
    subtitle: t('export.list.subtitle'),
  }
}

/** One job: the format names the page. */
export function useExportJobCopy(format: string | undefined) {
  const { t } = useTranslation()
  const title =
    format === undefined || format === ''
      ? t('export.label')
      : t('export.title', { format: format.toUpperCase() })

  return {
    items: [...useExportCrumbs(), { label: title }],
    title,
    subtitle: t('export.job.subtitle'),
  }
}

/** The new-job screen. */
export function useNewExportCopy() {
  const { t } = useTranslation()

  return {
    items: [...useExportCrumbs(), { label: t('credential.newExport') }],
    title: t('export.create.title'),
    subtitle: t('export.create.subtitle'),
  }
}
