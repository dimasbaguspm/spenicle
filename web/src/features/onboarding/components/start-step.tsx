import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

import { PresetPicker } from './preset-picker'
import { StepIntro } from './step-spread'
import { presetGroups, type Outcome } from '../model/presets'

/** Step 4: pick a starter pack for this region; nothing is added until the person asks. */
export function StartStep({
  chosen,
  outcomes,
  existing,
  running,
  onToggle,
  onAdd,
}: {
  chosen: ReadonlySet<string>
  outcomes: Readonly<Record<string, Outcome>>
  existing: ReadonlySet<string>
  running: boolean
  onToggle: (name: string) => void
  onAdd: () => void
}) {
  const { t } = useTranslation()
  const selected = presetGroups
    .flatMap((group) => group.rows)
    .filter((preset) => chosen.has(preset.name) && !existing.has(preset.name.toLowerCase()))

  return (
    <Panel className="p-5 sm:p-7">
      <div className="space-y-6">
        <StepIntro title={t('onboarding.start.title')}>
          {t('onboarding.start.description')}
        </StepIntro>

        <PresetPicker
          groups={presetGroups}
          chosen={chosen}
          outcomes={outcomes}
          existing={existing}
          onToggle={onToggle}
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button tone="quiet" loading={running} disabled={selected.length === 0} onClick={onAdd}>
            {t('welcome.create')}
          </Button>
          <Text as="p" tone="caption" className="text-text-muted">
            {t('onboarding.start.selectedCount', { count: selected.length })}
          </Text>
        </div>

        <div className="border-border bg-surface-sunken/30 flex items-start gap-2.5 rounded-lg border p-3.5">
          <Sparkles
            className="text-accent mt-0.5 size-4 shrink-0"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <Text as="p" tone="caption" className="text-text-muted">
            {t('onboarding.start.later')}
          </Text>
        </div>
      </div>
    </Panel>
  )
}
