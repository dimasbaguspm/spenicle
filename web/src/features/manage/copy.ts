import { useTranslation } from 'react-i18next'

import { tours } from '@/shared/lib/tour'

export function useManageCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.manage,
    items: [{ label: t('manage.crumb') }],
    title: t('manage.title'),
    subtitle: t('manage.subtitle'),
  }
}

/** The rates screen lives under manage: the sheet, one row per pair, for the day picked. */
