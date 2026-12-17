import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { ThemePreview } from '@/shared/ui/primitives/theme-preview'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { useTheme, type ThemeChoice } from '@/app/providers'

type Option = { choice: ThemeChoice; label: string; caption: string; Icon: LucideIcon }

/**
 * The mode, chosen by looking at it. Each option is a miniature of the screen it produces,
 * drawn from the same semantic tokens the real one uses, in the palette currently selected.
 */
export function ThemePicker() {
  const { t } = useTranslation()
  const { mode, setMode, palette } = useTheme()

  const options: Option[] = [
    {
      choice: 'light',
      label: t('theme.light'),
      caption: t('theme.lightCaption'),
      Icon: Sun,
    },
    {
      choice: 'dark',
      label: t('theme.dark'),
      caption: t('theme.darkCaption'),
      Icon: Moon,
    },
    {
      choice: 'system',
      label: t('theme.system'),
      caption: t('theme.systemCaption'),
      Icon: Monitor,
    },
  ]

  return (
    <div role="radiogroup" aria-label={t('theme.modeGroup')} className="grid gap-3 sm:grid-cols-3">
      {options.map(({ choice: option, label, caption, Icon }) => {
        const active = mode === option

        return (
          <label
            key={option}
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
              name="theme"
              value={option}
              checked={active}
              onChange={() => {
                setMode(option)
              }}
              className="sr-only"
            />

            <Preview choice={option} palette={palette} />

            <span className="flex items-center gap-2">
              <Icon
                className={cn('size-4', active ? 'text-primary' : 'text-text-muted')}
                aria-hidden="true"
                strokeWidth={1.75}
              />
              <Text as="span" tone="body" className="flex-1">
                {label}
              </Text>
              {active ? (
                <Check className="text-primary size-4" aria-hidden="true" strokeWidth={2} />
              ) : null}
            </span>

            <Text as="span" tone="caption" className="text-text-faint">
              {caption}
            </Text>
          </label>
        )
      })}
    </div>
  )
}

function Preview({
  choice,
  palette,
}: {
  choice: ThemeChoice
  palette: Parameters<typeof ThemePreview>[0]['palette']
}) {
  if (choice === 'system') {
    return (
      <span
        aria-hidden="true"
        className="border-border grid grid-cols-2 overflow-hidden rounded-md border"
      >
        <ThemePreview theme="light" palette={palette} />
        <ThemePreview theme="dark" palette={palette} />
      </span>
    )
  }

  return (
    <span aria-hidden="true" className="border-border block overflow-hidden rounded-md border">
      <ThemePreview theme={choice} palette={palette} />
    </span>
  )
}
