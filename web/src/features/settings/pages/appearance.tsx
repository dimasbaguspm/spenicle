import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { Text } from '@/shared/ui/primitives/text'
import { PalettePicker } from '../components/palette-picker'
import { SceneControls } from '../components/scene-controls'
import { ScenePicker } from '../components/scene-picker'
import { SceneStylePicker } from '../components/scene-style-picker'
import { useAppearanceCopy } from '../copy'

type AppearanceTab = 'colours' | 'background' | 'tuning'

function useTabs() {
  const { t } = useTranslation()

  return [
    { value: 'colours', label: t('settings.appearance.coloursTitle') },
    { value: 'background', label: t('settings.appearance.backgroundTitle') },
    { value: 'tuning', label: t('settings.appearance.tuningTitle') },
  ]
}

/** Colours, the background scene and how lively it feels — all device-local. */
export function AppearancePage() {
  const { t } = useTranslation()
  const copy = useAppearanceCopy()
  const tabs = useTabs()
  const [tab, setTab] = useState<AppearanceTab>('colours')

  return (
    <div className="space-y-5">
      <PageHeader {...copy} />

      <div className="max-w-xl">
        <SegmentGroup
          block
          value={tab}
          options={tabs}
          onValueChange={(next) => {
            setTab(next as AppearanceTab)
          }}
        />
      </div>

      <Panel pad="md">
        {tab === 'colours' ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <Text as="h2" tone="title">
                {t('settings.appearance.coloursTitle')}
              </Text>
              <Text as="p" tone="caption" className="text-text-muted">
                {t('settings.appearance.coloursHint')}
              </Text>
            </div>
            <PalettePicker />
          </div>
        ) : null}

        {tab === 'background' ? (
          <div className="space-y-5">
            <div className="space-y-1">
              <Text as="h2" tone="title">
                {t('settings.appearance.backgroundTitle')}
              </Text>
              <Text as="p" tone="caption" className="text-text-muted">
                {t('settings.appearance.backgroundHint')}
              </Text>
            </div>
            <ScenePicker />
            <div className="border-border space-y-3 border-t pt-5">
              <div className="space-y-1">
                <Text as="h3" tone="section" className="text-text-muted">
                  {t('settings.appearance.styleTitle')}
                </Text>
                <Text as="p" tone="caption" className="text-text-muted">
                  {t('settings.appearance.styleHint')}
                </Text>
              </div>
              <SceneStylePicker />
            </div>
          </div>
        ) : null}

        {tab === 'tuning' ? (
          <div className="space-y-5">
            <div className="space-y-1">
              <Text as="h2" tone="title">
                {t('settings.appearance.tuningTitle')}
              </Text>
              <Text as="p" tone="caption" className="text-text-muted">
                {t('settings.appearance.tuningHint')}
              </Text>
            </div>
            <SceneControls />
            <Text as="p" tone="caption" className="text-text-faint">
              {t('settings.appearance.reducedMotionNote')}
            </Text>
          </div>
        ) : null}
      </Panel>
    </div>
  )
}
