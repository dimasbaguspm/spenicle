import { RotateCcw } from 'lucide-react'
import { useId, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import { useAtmosphere, type ProfileControl } from '@/app/providers'
import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'

type SliderKey = ProfileControl

const controls: readonly { key: SliderKey; labelKey: string; hintKey: string; unit?: string }[] = [
  {
    key: 'density',
    labelKey: 'settings.appearance.density',
    hintKey: 'settings.appearance.densityHint',
  },
  {
    key: 'velocity',
    labelKey: 'settings.appearance.velocity',
    hintKey: 'settings.appearance.velocityHint',
  },
  {
    key: 'opacity',
    labelKey: 'settings.appearance.opacity',
    hintKey: 'settings.appearance.opacityHint',
    unit: '%',
  },
]

/** Three plain sliders for the active scene, saved automatically on this device. */
export function SceneControls() {
  const { t } = useTranslation()
  const { profile, setControl, isDefault, resetScene, resetAll, hasStored } = useAtmosphere()
  const baseId = useId()

  return (
    <div className="space-y-5">
      <div className="space-y-5">
        {controls.map((control) => {
          const id = `${baseId}-${control.key}`
          const value = profile[control.key]
          const hintId = `${id}-hint`
          const valueId = `${id}-value`

          return (
            <div key={control.key} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={id} className="text-text text-sm font-medium">
                  {t(control.labelKey as never)}
                </label>
                <Text as="span" tone="figure" className="text-text-muted text-xs">
                  {value}
                  {control.unit ?? ''}
                </Text>
              </div>
              <input
                id={id}
                type="range"
                min={0}
                max={100}
                step={1}
                value={value}
                aria-describedby={hintId}
                aria-valuetext={`${value}${control.unit ?? ''}`}
                onChange={(event) => {
                  setControl(control.key, Number(event.target.value))
                }}
                className="scene-range w-full"
                style={{ '--scene-range': `${value}%` } as CSSProperties}
              />
              <div className="flex items-center justify-between gap-3">
                <Text as="p" tone="caption" id={hintId} className="text-text-faint">
                  {t(control.hintKey as never)}
                </Text>
                <span id={valueId} className="sr-only">
                  {value}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Text as="p" tone="caption" className="text-text-faint">
          {t('settings.appearance.savedNote')}
        </Text>
        <div className="flex flex-wrap gap-2">
          <Button
            tone="quiet"
            size="sm"
            leadingIcon={RotateCcw}
            disabled={isDefault}
            onClick={resetScene}
          >
            {t('settings.appearance.resetScene')}
          </Button>
          <Button tone="ghost" size="sm" disabled={!hasStored} onClick={resetAll}>
            {t('settings.appearance.resetAll')}
          </Button>
        </div>
      </div>
    </div>
  )
}
