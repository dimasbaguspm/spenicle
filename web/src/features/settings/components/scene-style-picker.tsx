import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useAtmosphere } from '@/app/providers'
import { cn } from '@/shared/lib/cn'
import { sceneStyleIds } from '@/shared/theme/atmosphere'
import { Text } from '@/shared/ui/primitives/text'

import { styleIcons } from './scene-icons'

/** How the scene is drawn, independent of the palette colours. */
export function SceneStylePicker() {
  const { t } = useTranslation()
  const { profile, setStyle } = useAtmosphere()

  return (
    <div
      role="radiogroup"
      aria-label={t('theme.sceneStyles.group')}
      className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4"
    >
      {sceneStyleIds.map((style) => {
        const active = profile.style === style
        const Icon = styleIcons[style]

        return (
          <label
            key={style}
            className={cn(
              'group flex h-full cursor-pointer flex-col gap-2 rounded-lg border p-3 transition-colors sm:p-3.5',
              'focus-within:ring-primary/30 focus-within:ring-2',
              active
                ? 'border-primary bg-primary-soft/40'
                : 'border-border hover:border-border-strong',
            )}
          >
            <input
              type="radio"
              name="scene-style"
              value={style}
              checked={active}
              onChange={() => {
                setStyle(style)
              }}
              className="sr-only"
            />
            <span className="flex items-center justify-between gap-2">
              <Icon
                className={cn('size-4', active ? 'text-primary' : 'text-text-muted')}
                aria-hidden="true"
                strokeWidth={1.75}
              />
              {active ? (
                <Check
                  className="text-primary size-4 shrink-0"
                  aria-hidden="true"
                  strokeWidth={2}
                />
              ) : null}
            </span>
            <span className="min-w-0">
              <Text as="span" tone="body" className="block font-medium">
                {t(`theme.sceneStyles.${style}` as never)}
              </Text>
              <Text as="span" tone="caption" className="text-text-faint mt-0.5 block">
                {t(`theme.sceneStyles.${style}Caption` as never)}
              </Text>
            </span>
          </label>
        )
      })}
    </div>
  )
}
