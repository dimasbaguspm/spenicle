import { Palette } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'

import type { AppearanceEntity, ResolvedAppearance } from '../model/appearance'
import { AppearanceTile } from './appearance-tile'

export function AppearanceSummary({
  preview,
  name,
  entity,
  onChange,
}: {
  preview: ResolvedAppearance
  name: string
  entity: AppearanceEntity
  onChange: (next: boolean) => void
}) {
  const { t } = useTranslation()

  return (
    <div className="border-border bg-surface-sunken/40 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <AppearanceTile value={preview} name={name} size="lg" />
        <div className="min-w-0">
          <Text as="p" tone="section">
            {t('appearance.title')}
          </Text>
          <Text as="p" tone="caption" className="text-text-muted mt-1">
            {t(`appearance.hint.${entity}`)}
          </Text>
        </div>
      </div>

      <Button tone="quiet" size="sm" leadingIcon={Palette} onClick={() => onChange(true)}>
        {t('appearance.change')}
      </Button>
    </div>
  )
}
