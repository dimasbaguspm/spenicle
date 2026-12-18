import { useTranslation } from 'react-i18next'

import type { Settings } from '@/shared/api/types'
import { Text } from '@/shared/ui/primitives/text'
import { absent } from '@/shared/lib/text'

/** The two facts a reader needs at the top of Manage: what the ledger is kept in and its day. */
export function SettingsFacts({ settings }: { settings: Settings | undefined }) {
  const { t } = useTranslation()
  const facts = [
    {
      label: t('settings.facts.baseCurrency'),
      value: settings?.base_currency ?? absent,
    },
    {
      label: t('settings.facts.timezone'),
      value: settings?.timezone ?? absent,
    },
  ]

  return (
    <section className="grid gap-3 px-5 py-3.5 sm:grid-cols-2 sm:px-6">
      {facts.map((fact) => (
        <div key={fact.label} className="flex items-baseline gap-2">
          <Text as="p" tone="caption" className="text-text-faint">
            {fact.label}
          </Text>
          <Text as="p" tone="figure" className="text-text">
            {fact.value}
          </Text>
        </div>
      ))}
    </section>
  )
}
