import { Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useAtmosphere } from '@/app/providers'
import { cn } from '@/shared/lib/cn'
import {
  scenes,
  sceneCategories,
  type SceneCategory,
  type SceneId,
} from '@/shared/theme/atmosphere'
import { Text } from '@/shared/ui/primitives/text'

import { sceneIcons } from './scene-icons'

type CategoryFilter = 'all' | SceneCategory

const filters: readonly CategoryFilter[] = ['all', ...sceneCategories]

/**
 * Pick the scene by name and a small picture, with a category strip so a long
 * catalogue stays quick to scan on a phone. One story line below the grid says
 * what the selected scene will do in plain words.
 */
export function ScenePicker() {
  const { t } = useTranslation()
  const { scene: selected, setScene } = useAtmosphere()
  const [filter, setFilter] = useState<CategoryFilter>('all')
  const visible = filter === 'all' ? scenes : scenes.filter((scene) => scene.category === filter)
  const SelectedIcon = sceneIcons[selected]

  return (
    <div className="space-y-4">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="sr-only">{t('settings.appearance.categoryLabel')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {filters.map((item) => {
            const active = filter === item
            const label =
              item === 'all'
                ? t('settings.appearance.allScenes')
                : t(`settings.appearance.categories.${item}` as never)

            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFilter(item)
                }}
                className={cn(
                  'focus-visible:ring-primary/50 shrink-0 rounded-full border px-3 py-1.5 text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none',
                  active
                    ? 'border-primary bg-primary-soft text-text'
                    : 'border-border text-text-muted hover:border-border-strong hover:text-text',
                )}
              >
                {label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div
        role="radiogroup"
        aria-label={t('settings.appearance.sceneGroup')}
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4"
      >
        {visible.map((option) => {
          const active = selected === option.id
          const Icon = sceneIcons[option.id as SceneId]

          return (
            <label
              key={option.id}
              className={cn(
                'scene-card group relative flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 transition-colors sm:gap-3 sm:p-3',
                'focus-within:ring-primary/30 focus-within:ring-2',
                active
                  ? 'border-primary bg-primary-soft/40'
                  : 'border-border hover:border-border-strong',
              )}
            >
              <input
                type="radio"
                name="scene"
                value={option.id}
                checked={active}
                onChange={() => {
                  setScene(option.id)
                }}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="scene-card-art text-primary relative flex size-10 shrink-0 items-center justify-center rounded-md border sm:size-11"
              >
                <Icon className="size-4 sm:size-[1.125rem]" strokeWidth={1.6} />
                {active ? (
                  <span className="bg-primary text-on-primary absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full">
                    <Check className="size-2.5" strokeWidth={3} />
                  </span>
                ) : null}
              </span>
              <Text
                as="span"
                tone="body"
                className="min-w-0 flex-1 truncate text-[0.8125rem] sm:text-sm"
              >
                {t(`theme.scenes.${option.id}.name` as never)}
              </Text>
            </label>
          )
        })}
      </div>

      <div className="border-border bg-surface-sunken/40 flex items-start gap-3 rounded-md border p-3">
        <SelectedIcon
          className="text-accent mt-0.5 size-4 shrink-0"
          aria-hidden="true"
          strokeWidth={1.75}
        />
        <div className="min-w-0 space-y-0.5">
          <Text as="p" tone="body" className="font-medium">
            {t(`theme.scenes.${selected}.name` as never)}
          </Text>
          <Text as="p" tone="caption" className="text-text-muted">
            {t(`theme.scenes.${selected}.story` as never)}
          </Text>
        </div>
      </div>
    </div>
  )
}
