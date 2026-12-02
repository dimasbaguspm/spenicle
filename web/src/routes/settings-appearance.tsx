import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { LanguagePicker, ThemePicker, useAppearanceCopy } from '@/modules'
import { useTheme } from '@/providers'

/**
 * The two preferences this instance stores on the device rather than in the ledger: the palette and
 * the language. Both are worth a screen for the same reason — the choice is looked at or read
 * rather than described, and "match the client" is a decision a person makes once and stops
 * thinking about, so each says what is on screen right now, which is the only thing that hides.
 */
export function AppearancePage() {
  const { t } = useTranslation()
  const copy = useAppearanceCopy()
  const { theme, choice } = useTheme()

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <div className="space-y-4 px-5 py-5 sm:px-6">
          <ThemePicker />

          <Text as="p" tone="caption" className="text-text-faint">
            {choice === 'system'
              ? t('settings.appearance.nowSystem', {
                  theme:
                    theme === 'dark'
                      ? t('settings.appearance.dark')
                      : t('settings.appearance.light'),
                })
              : t('settings.appearance.nowPinned', {
                  theme:
                    theme === 'dark'
                      ? t('settings.appearance.dark')
                      : t('settings.appearance.light'),
                })}
          </Text>

          <div className="border-border border-t pt-4">
            <LanguagePicker />
          </div>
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
