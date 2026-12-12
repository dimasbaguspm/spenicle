import { useParams } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/components/primitives/page-header'
import { Text } from '@/components/primitives/text'
import { useApiError } from '@/hooks/use-api-error'
import { useCaptureMessage, useMessage, useRefreshMessage } from '@/hooks/queries/use-intake'
import { MessageDetail } from '@/modules'

/**
 * One mail on its own page: the words it carried, the document it came with, the moments it went
 * through, and the moves a person has — capture it, read the capture it became, or ask again.
 */
export function MessageDetailPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const { ref } = useParams({ from: '/manage/messages/$ref' })
  const message = useMessage(ref)
  const refresh = useRefreshMessage()
  const capture = useCaptureMessage()

  const subject = message.data?.subject

  return (
    <div className="space-y-6">
      <PageHeader
        items={[
          { label: t('manage.crumb'), to: '/manage' },
          { label: t('message.crumb'), to: '/manage/messages' },
          { label: subject ?? t('message.detail') },
        ]}
        title={subject === undefined || subject === '' ? t('message.noSubject') : subject}
        subtitle={t('message.detailSubtitle')}
      />

      <MessageDetail
        data={message.data}
        loading={message.isPending}
        error={message.error === null ? undefined : apiError(message.error)}
        rereading={refresh.isPending}
        capturing={capture.isPending}
        onReread={() => {
          refresh.mutate(ref)
        }}
        onCapture={() => {
          capture.mutate(ref)
        }}
      />

      {capture.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(capture.error)}
        </Text>
      )}
    </div>
  )
}
