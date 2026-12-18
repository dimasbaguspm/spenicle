import { useTranslation } from 'react-i18next'

import { useApiError } from '@/shared/hooks/use-api-error'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

/** The one plate a report shows while its read is in flight or when it failed. */
export function ReportState({ error }: { error: unknown }) {
  const { t } = useTranslation()
  const apiError = useApiError()

  return (
    <Panel>
      <Text as="p" tone="muted" className="p-5 sm:p-6" role={error === null ? undefined : 'alert'}>
        {error === null ? t('analytics.reading') : apiError(error)}
      </Text>
    </Panel>
  )
}
