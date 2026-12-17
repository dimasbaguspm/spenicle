import { useTranslation } from 'react-i18next'

export function useManageCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb') }],
    title: t('manage.title'),
    subtitle: t('manage.subtitle'),
  }
}

/** The rates screen lives under manage: the sheet, one row per pair, for the day picked. */
