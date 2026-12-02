import { useTranslation } from 'react-i18next'

import { tours } from '@/lib/tour'

/** The hub: everything a person keeps, and the queues the worker fills. */
export function useManageCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb') }],
    title: t('manage.title'),
    subtitle: t('manage.subtitle'),
  }
}

/** The rates screen lives under manage: the sheet, one row per pair, for the day picked. */
export function useRatesCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.rates,
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('manage.rates') }],
    title: t('manage.ratesTitle'),
    subtitle: t('manage.ratesSubtitle'),
  }
}
