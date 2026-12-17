import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { useTheme, type ThemeChoice } from '@/app/providers/theme-provider'

const options: {
  choice: ThemeChoice
  key: 'theme.light' | 'theme.dark' | 'theme.system'
  Icon: typeof Sun
}[] = [
  { choice: 'light', key: 'theme.light', Icon: Sun },
  { choice: 'dark', key: 'theme.dark', Icon: Moon },
  { choice: 'system', key: 'theme.system', Icon: Monitor },
]

/**
 * The theme control: three states, because "follow the client" is a decision a person can make
 * and un-make. The pressed one is the current choice, and the icon says which theme is on screen.
 */
export function ThemeToggle() {
  const { t } = useTranslation()
  const { choice, setTheme } = useTheme()

  return (
    <fieldset className="border-border m-0 flex items-center gap-0.5 rounded-md border p-0.5">
      <legend className="sr-only">{t('theme.group')}</legend>
      {options.map(({ choice: option, key, Icon }) => {
        const active = choice === option
        const label = t(key)

        return (
          <Button
            key={option}
            tone={active ? 'quiet' : 'ghost'}
            size="sm"
            className={`h-7 w-7 px-0 ${active ? 'border-border-strong text-text' : 'text-text-faint'}`}
            aria-label={label}
            aria-pressed={active}
            title={label}
            onClick={() => {
              setTheme(option)
            }}
          >
            <Icon className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          </Button>
        )
      })}
    </fieldset>
  )
}
