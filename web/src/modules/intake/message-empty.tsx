import { MailOpen } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/components/primitives/text'

/** The right pane before a row is chosen: a quiet prompt, not a second empty list. */
export function MessageReaderEmpty() {
  const { t } = useTranslation()

  return (
    <div className="flex min-h-[28rem] flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="border-border bg-surface-sunken text-text-muted flex size-12 items-center justify-center rounded-full border">
        <MailOpen className="size-5" aria-hidden="true" strokeWidth={1.5} />
      </div>
      <div className="max-w-xs space-y-1">
        <Text as="p" tone="section">
          {t('message.selectTitle')}
        </Text>
        <Text as="p" tone="caption">
          {t('message.selectBody')}
        </Text>
      </div>
    </div>
  )
}
