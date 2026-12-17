import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { cn } from '@/shared/lib/cn'

import { normalizeHex } from '../model/appearance'
import { colorPresets } from '../model/catalog'

export function ColorPicker({
  hexText,
  currentHex,
  invalid,
  showHeading,
  onHexText,
  onPreset,
  onNativeColor,
}: {
  hexText: string
  currentHex: string
  invalid: boolean
  showHeading: boolean
  onHexText: (raw: string) => void
  onPreset: (hex: string) => void
  onNativeColor: (raw: string) => void
}) {
  const { t } = useTranslation()
  const selectedHex = normalizeHex(hexText)

  return (
    <div className="space-y-2">
      {showHeading ? (
        <Text as="p" tone="section">
          {t('appearance.colorLabel')}
        </Text>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {colorPresets.map((preset) => {
          const selected = selectedHex === preset.hex
          const label = t(`appearance.colors.${preset.key}` as never)

          return (
            <button
              key={preset.key}
              type="button"
              aria-label={label}
              aria-pressed={selected}
              title={label}
              style={{ backgroundColor: preset.hex }}
              className={cn(
                'focus-visible:ring-accent/50 size-7 rounded-full border-2 transition-transform focus-visible:ring-2 focus-visible:outline-none',
                selected
                  ? 'scale-110 border-[var(--color-text)]'
                  : 'border-transparent hover:scale-105',
              )}
              onClick={() => {
                onPreset(preset.hex)
              }}
            />
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <input
          type="color"
          aria-label={t('appearance.customColor')}
          value={normalizeHex(currentHex) ?? '#C7A252'}
          className="border-border bg-transparent h-10 w-12 cursor-pointer rounded-md border p-1"
          onChange={(event) => {
            onNativeColor(event.target.value)
          }}
        />
        <TextInput
          aria-label={t('appearance.hexLabel')}
          placeholder="#B23A3F"
          size="sm"
          value={hexText}
          className="h-10 w-28 font-mono"
          onChange={(event) => {
            onHexText(event.target.value)
          }}
        />
        <Text as="p" tone="caption" className="text-text-faint">
          {invalid ? t('appearance.invalidHex') : t('appearance.hexHint')}
        </Text>
      </div>
    </div>
  )
}
