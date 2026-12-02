import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'
import { useTheme, type Theme, type ThemeChoice } from '@/providers'

type Option = { choice: ThemeChoice; label: string; caption: string; Icon: LucideIcon }

/**
 * The theme, chosen by looking at it. Each option is a miniature of the screen it produces, drawn
 * from the same semantic tokens the real one uses, so a person picks the palette instead of reading
 * the word for it. A real radio input carries the choice: the arrow keys, the grouping and the
 * "this one" announcement come from the platform rather than from a re-implementation.
 */
export function ThemePicker() {
  const { t } = useTranslation()
  const { choice, setTheme } = useTheme()

  const options: Option[] = [
    {
      choice: 'light',
      label: t('settings.appearance.light'),
      caption: t('settings.appearance.lightCaption'),
      Icon: Sun,
    },
    {
      choice: 'dark',
      label: t('settings.appearance.dark'),
      caption: t('settings.appearance.darkCaption'),
      Icon: Moon,
    },
    {
      choice: 'system',
      label: t('settings.appearance.system'),
      caption: t('settings.appearance.systemCaption'),
      Icon: Monitor,
    },
  ]

  return (
    <div
      role="radiogroup"
      aria-label={t('settings.appearance.themeGroup')}
      className="grid gap-3 sm:grid-cols-3"
    >
      {options.map(({ choice: option, label, caption, Icon }) => {
        const active = choice === option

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
                setTheme(option)
              }}
              className="sr-only"
            />

            <Preview choice={option} />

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

/**
 * The miniature. A pinned choice shows one sheet; "match the client" shows both halves, because
 * the option is two possible screens and a single sheet would be a lie about which.
 */
function Preview({ choice }: { choice: ThemeChoice }) {
  if (choice === 'system') {
    return (
      <span
        aria-hidden="true"
        className="border-border grid grid-cols-2 overflow-hidden rounded-md border"
      >
        <Sheet theme="light" />
        <Sheet theme="dark" />
      </span>
    )
  }

  return (
    <span aria-hidden="true" className="border-border block overflow-hidden rounded-md border">
      <Sheet theme={choice} />
    </span>
  )
}

/** One sheet in one theme: the tokens are scoped by the attribute, so it paints what it promises. */
function Sheet({ theme }: { theme: Theme }) {
  return (
    <span data-theme={theme} className="bg-surface block space-y-2 p-2.5">
      <span className="flex items-center justify-between">
        <span className="bg-text block h-1.5 w-9 rounded-full opacity-70" />
        <span className="bg-primary block size-2 rounded-full" />
      </span>
      <span className="bg-text-muted block h-1 w-14 rounded-full opacity-50" />
      <span className="flex items-end gap-1">
        <span className="bg-primary block h-3.5 w-1.5 rounded-sm" />
        <span className="bg-accent block h-5 w-1.5 rounded-sm" />
        <span className="bg-primary block h-2.5 w-1.5 rounded-sm opacity-50" />
      </span>
    </span>
  )
}
