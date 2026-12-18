import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useFont } from '@/app/providers'
import { cn } from '@/shared/lib/cn'
import { fonts } from '@/shared/theme/fonts'
import { Text } from '@/shared/ui/primitives/text'

/**
 * The typography pair, previewed in its own face so the card shows the choice and the label
 * before the screen behind it repaints. Picking one changes only this browser's stored font.
 */
export function FontPicker() {
  const { t } = useTranslation()
  const { font, setFont } = useFont()

  return (
    <div
      role="radiogroup"
      aria-label={t('settings.font.group')}
      className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4"
    >
      {fonts.map((option) => {
        const active = font === option.id

        return (
          <label
            key={option.id}
            data-font={option.id}
            className={cn(
              'group flex h-full cursor-pointer flex-col gap-2.5 rounded-lg border p-2.5 transition-colors sm:gap-3 sm:p-3.5',
              'focus-within:ring-primary/30 focus-within:ring-2',
              active
                ? 'border-primary bg-primary-soft/40'
                : 'border-border hover:border-border-strong',
            )}
          >
            <input
              type="radio"
              name="font"
              value={option.id}
              checked={active}
              onChange={() => {
                setFont(option.id)
              }}
              className="sr-only"
            />
            <span className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="font-display text-text text-xl leading-none font-semibold sm:text-2xl">
                  Aa
                </span>
                <span className="font-mono text-text-muted text-[0.6875rem] tabular-nums sm:text-xs">
                  1,234.50
                </span>
              </span>
              {active ? (
                <Check
                  className="text-primary size-4 shrink-0"
                  aria-hidden="true"
                  strokeWidth={2}
                />
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <Text as="span" tone="body" className="block font-medium">
                {t(option.labelKey as never)}
              </Text>
              <Text as="span" tone="caption" className="text-text-faint mt-1 hidden sm:block">
                {t(option.captionKey as never)}
              </Text>
            </span>
          </label>
        )
      })}
    </div>
  )
}
