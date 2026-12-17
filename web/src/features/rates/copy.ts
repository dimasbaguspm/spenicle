import { useTranslation } from 'react-i18next'

import { tours } from '@/shared/lib/tour'

export function useRatesCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.rates,
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('manage.rates') }],
    title: t('manage.ratesTitle'),
    subtitle: t('manage.ratesSubtitle'),
  }
}
