import { Receipt } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/components/primitives/text'

/** The right pane before a capture is chosen: the queue asks for one decision at a time. */
export function CaptureReaderEmpty() {
  const { t } = useTranslation()

  return (
    <div className="flex min-h-[28rem] flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="border-border bg-surface-sunken text-text-muted flex size-12 items-center justify-center rounded-full border">
        <Receipt className="size-5" aria-hidden="true" strokeWidth={1.5} />
      </div>
      <div className="max-w-xs space-y-1">
        <Text as="p" tone="section">
          {t('capture.selectTitle')}
        </Text>
        <Text as="p" tone="caption">
          {t('capture.selectBody')}
        </Text>
      </div>
    </div>
  )
}
