import { Check, Languages, Monitor, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import type { LanguageChoice } from '@/shared/i18n'
import { cn } from '@/shared/lib/cn'
import { useLocale } from '@/app/providers'

type Option = {
  choice: LanguageChoice
  label: string
  caption?: string
  Icon: LucideIcon
}

/**
 * The language, chosen by reading it. Each option names the language in that language, so a reader
 * who cannot read the current one can still find their own; the third card is the device's own tag,
 * which is the choice that survives moving between a phone and a desk.
 *
 * The same card as `PalettePicker`, because they are both browser-local appearance choices and a
 * person should not have to learn a second control to pick the second one.
 */
export function LanguagePicker() {
  const { t } = useTranslation()
  const { choice, setLanguage } = useLocale()

  const name: Record<'en' | 'id', string> = {
    en: t('settings.language.english'),
    id: t('settings.language.indonesian'),
  }

  const options: Option[] = [
    { choice: 'en', label: name.en, Icon: Languages },
    { choice: 'id', label: name.id, Icon: Languages },
    {
      choice: 'system',
      label: t('settings.language.system'),
      caption: t('settings.language.systemCaption'),
      Icon: Monitor,
    },
  ]

  return (
    <div
      role="radiogroup"
      aria-label={t('settings.language.group')}
      className="grid gap-3 sm:grid-cols-3"
    >
      {options.map(({ choice: option, label, caption, Icon }) => {
        const active = choice === option

        return (
          <label
            key={option}
            className={cn(
              'group flex h-full cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors',
              'focus-within:ring-primary/30 focus-within:ring-2',
              active
                ? 'border-primary bg-primary-soft/40'
                : 'border-border hover:border-border-strong',
            )}
          >
            <input
              type="radio"
              name="language"
              value={option}
              checked={active}
              onChange={() => {
                setLanguage(option)
              }}
              className="sr-only"
            />

            <Icon
              className={cn('mt-0.5 size-4 shrink-0', active ? 'text-primary' : 'text-text-muted')}
              aria-hidden="true"
              strokeWidth={1.75}
            />
            <span className="min-w-0 flex-1">
              <Text as="span" tone="body" className="block">
                {label}
              </Text>
              {caption === undefined ? null : (
                <Text as="span" tone="caption" className="mt-1 block text-text-faint">
                  {caption}
                </Text>
              )}
            </span>
            {active ? (
              <Check
                className="text-primary mt-0.5 size-4 shrink-0"
                aria-hidden="true"
                strokeWidth={2}
              />
            ) : null}
          </label>
        )
      })}
    </div>
  )
}
