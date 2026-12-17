import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { LanguagePicker } from '../components/language-picker'
import { PalettePicker } from '../components/palette-picker'
import { ThemePicker } from '../components/theme-picker'
import { palettes, type PaletteId } from '@/shared/theme/palettes'
import { useAppearanceCopy } from '../copy'
import { useTheme } from '@/app/providers'

/**
 * The two preferences this instance stores on the device rather than in the ledger: the palette and
 * the language. Both are worth a screen for the same reason — the choice is looked at or read
 * rather than described, and "match the client" is a decision a person makes once and stops
 * thinking about, so each says what is on screen right now, which is the only thing that hides.
 */
function paletteLabelKey(id: PaletteId): string {
  return palettes.find((option) => option.id === id)?.labelKey ?? 'theme.palettes.spenicle'
}

export function AppearancePage() {
  const { t } = useTranslation()
  const copy = useAppearanceCopy()
  const { mode, resolvedMode, palette } = useTheme()

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <div className="space-y-5 px-5 py-5 sm:px-6">
          <div className="space-y-3">
            <Text as="p" tone="section">
              {t('theme.modeGroup')}
            </Text>
            <ThemePicker />
          </div>

          <div className="border-border space-y-3 border-t pt-4">
            <Text as="p" tone="section">
              {t('theme.paletteGroup')}
            </Text>
            <PalettePicker />
          </div>

          <Text as="p" tone="caption" className="text-text-faint">
            {mode === 'system'
              ? t('settings.appearance.nowSystem', {
                  mode: resolvedMode === 'dark' ? t('theme.dark') : t('theme.light'),
                  palette: t(paletteLabelKey(palette) as never),
                })
              : t('settings.appearance.nowPinned', {
                  mode: resolvedMode === 'dark' ? t('theme.dark') : t('theme.light'),
                  palette: t(paletteLabelKey(palette) as never),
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
