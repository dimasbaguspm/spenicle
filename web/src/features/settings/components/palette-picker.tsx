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
        className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-4"
      >
        {palettes.map((option) => {
          const active = palette === option.id

          return (
            <label
              key={option.id}
              className={cn(
                'palette-card group relative flex cursor-pointer flex-col gap-2 rounded-lg border p-2',
                'focus-within:ring-primary/30 focus-within:ring-2 sm:gap-3 sm:p-3',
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
                className="border-border relative block overflow-hidden rounded-md border"
              >
                <PalettePreview palette={option.id} />
                {active ? (
                  <span className="bg-primary text-on-primary absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full shadow-sm">
                    <Check className="size-3" aria-hidden="true" strokeWidth={2.5} />
                  </span>
                ) : null}
              </span>

              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  data-palette={option.id}
                  className="flex shrink-0 items-center gap-1"
                >
                  <span className="border-border bg-surface-raised block size-2 rounded-full border" />
                  <span className="bg-primary block size-2 rounded-full" />
                  <span className="bg-accent block size-2 rounded-full" />
                </span>
                <Text as="span" tone="body" className="flex-1 truncate text-[0.8125rem] sm:text-sm">
                  {t(option.labelKey as never)}
                </Text>
              </span>

              <Text as="span" tone="caption" className="text-text-faint hidden sm:block">
                {t(option.captionKey as never)}
              </Text>
            </label>
          )
        })}
      </div>
      {installed ? (
        <Text as="p" tone="caption" className="text-text-faint mt-3 hidden sm:block">
          {t('settings.appearance.homeIconNote')}
        </Text>
      ) : null}
    </>
  )
}
