import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PalettePreview } from '@/shared/ui/primitives/palette-preview'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { isInstalledApp } from '@/shared/lib/installed'
import { palettes } from '@/shared/theme/palettes'
import { usePalette } from '@/app/providers'

/**
 * The palette, chosen by looking at it. Palette and mode are independent: this
 * grid previews each preset under its own scoped tokens and persists only the palette id.
 */
export function PalettePicker() {
  const { t } = useTranslation()
  const { palette, setPalette } = usePalette()
  const installed = isInstalledApp()

  return (
    <>
      <div
        role="radiogroup"
        aria-label={t('theme.paletteGroup')}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {palettes.map((option) => {
          const active = palette === option.id

          return (
            <label
              key={option.id}
              className={cn(
                'palette-card group flex cursor-pointer flex-col gap-3 rounded-lg border p-3',
                'focus-within:ring-primary/30 focus-within:ring-2',
                active
                  ? 'border-primary bg-primary-soft/40'
                  : 'border-border hover:border-border-strong',
              )}
            >
              <input
                type="radio"
                name="palette"
                value={option.id}
                checked={active}
                onChange={() => {
                  setPalette(option.id)
                }}
                className="sr-only"
              />

              <span
                aria-hidden="true"
                className="border-border block overflow-hidden rounded-md border"
              >
                <PalettePreview palette={option.id} />
              </span>

              <span className="flex items-center gap-2">
                <Text as="span" tone="body" className="flex-1">
                  {t(option.labelKey as never)}
                </Text>
                {active ? (
                  <Check className="text-primary size-4" aria-hidden="true" strokeWidth={2} />
                ) : null}
              </span>

              <Text as="span" tone="caption" className="text-text-faint">
                {t(option.captionKey as never)}
              </Text>
            </label>
          )
        })}
      </div>
      {installed ? (
        <Text as="p" tone="caption" className="text-text-faint mt-3 block">
          {t('settings.appearance.homeIconNote')}
        </Text>
      ) : null}
    </>
  )
}
