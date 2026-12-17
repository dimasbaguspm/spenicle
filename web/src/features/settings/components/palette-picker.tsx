import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { ThemePreview } from '@/shared/ui/primitives/theme-preview'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { palettes } from '@/shared/theme/palettes'
import { useTheme } from '@/app/providers'

/**
 * The palette, chosen by looking at it. Palette and mode are independent: this
 * grid previews each preset in the current resolved mode, under its own scoped
 * tokens, and persists only the palette id.
 */
export function PalettePicker() {
  const { t } = useTranslation()
  const { palette, resolvedMode, setPalette } = useTheme()

  return (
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
              'group flex cursor-pointer flex-col gap-3 rounded-lg border p-3 transition-colors',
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
              <ThemePreview theme={resolvedMode} palette={option.id} />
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
  )
}
