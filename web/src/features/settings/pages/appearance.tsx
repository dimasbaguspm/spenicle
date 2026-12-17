import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { PalettePicker } from '../components/palette-picker'
import { useAppearanceCopy } from '../copy'

/** The palette this browser uses; language is its own settings page. */
export function AppearancePage() {
  const { t } = useTranslation()
  const copy = useAppearanceCopy()

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <div className="space-y-4 px-5 py-5 sm:px-6">
          <PalettePicker />

          <Text as="p" tone="caption" className="text-text-faint">
            {t('settings.appearance.caption')}
          </Text>
        </div>
      </Panel>

      <Panel>
        <div className="divide-border divide-y">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4 sm:px-6">
            <Text as="p" tone="section">
              {t('settings.appearance.whereTitle')}
            </Text>
            <Text as="p" tone="muted" className="text-sm">
              {t('settings.appearance.whereBody')}
            </Text>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4 sm:px-6">
            <Text as="p" tone="section">
              {t('settings.appearance.costTitle')}
            </Text>
            <Text as="p" tone="muted" className="text-sm">
              {t('settings.appearance.costBody')}
            </Text>
          </div>
        </div>
      </Panel>
    </div>
  )
}
