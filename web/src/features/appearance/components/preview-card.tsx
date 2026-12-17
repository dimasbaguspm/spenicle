import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'

import type { ResolvedAppearance } from '../model/appearance'
import { AppearanceTile } from './appearance-tile'

export function PreviewCard({
  preview,
  name,
  iconSrc,
}: {
  preview: ResolvedAppearance
  name: string
  iconSrc?: string | undefined
}) {
  const { t } = useTranslation()

  return (
    <div className="border-border bg-surface-sunken/40 flex items-center gap-3 rounded-lg border p-3">
      <AppearanceTile value={preview} name={name} size="lg" iconSrc={iconSrc} />
      <div className="min-w-0">
        <Text as="p" tone="body" className="truncate font-medium">
          {name}
        </Text>
        <Text as="p" tone="caption" className="text-text-faint">
          {t('appearance.previewHint')}
        </Text>
      </div>
    </div>
  )
}
