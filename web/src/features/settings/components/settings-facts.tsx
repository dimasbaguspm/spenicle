import { useTranslation } from 'react-i18next'

import type { Settings } from '@/shared/api/types'
import { Text } from '@/shared/ui/primitives/text'
import { absent } from '@/shared/lib/text'

/** The three facts about the app a self-hoster needs to read back: no edits, all locked. */
export function SettingsFacts({ settings }: { settings: Settings | undefined }) {
  const { t } = useTranslation()
  const facts = [
    {
      label: t('settings.facts.baseCurrency'),
      value: settings?.base_currency ?? absent,
      locked: t('settings.facts.locked'),
    },
    {
      label: t('settings.facts.timezone'),
      value: settings?.timezone ?? absent,
      locked: t('settings.facts.setAtBoot'),
    },
    {
      label: t('settings.facts.extraction'),
      value:
        settings?.extraction_enabled === true
          ? t('settings.facts.wired')
          : t('settings.facts.manual'),
      locked: t('settings.facts.fromEnvironment'),
    },
  ]

  return (
    <section className="grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
      {facts.map((fact) => (
        <div key={fact.label} className="space-y-1">
          <Text as="p" tone="section">
            {fact.label}
          </Text>
          <Text as="p" tone="figure" className="text-text">
            {fact.value}
          </Text>
          <Text as="p" tone="caption">
            {fact.locked}
          </Text>
        </div>
      ))}
    </section>
  )
}
