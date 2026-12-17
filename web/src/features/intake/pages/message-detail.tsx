import { Link, useParams, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'

import { Text } from '@/shared/ui/primitives/text'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useCaptureMessage, useMessage, useRefreshMessage } from '../queries'
import { MessageDetail } from '../components/message-detail'

/**
 * One mail in the inbox's reader pane: the words it carried, the document it came with, and the
 * moves a person has — capture it, open the capture it became, or ask the provider again. On a
 * phone this is its own screen with a way back to the list; on a desk the list stays beside it.
 */
export function MessageDetailPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const { ref } = useParams({ from: '/manage/mail/messages/$ref' })
  const search = useSearch({ from: '/manage/mail/messages' })
  const message = useMessage(ref)
  const refresh = useRefreshMessage()
  const capture = useCaptureMessage()

  return (
    <div>
      <div className="border-border border-b px-4 py-3 lg:hidden">
        <Link
          to="/manage/mail/messages"
          search={search}
          className="text-text-muted hover:text-text focus-visible:ring-accent/40 inline-flex items-center gap-1.5 rounded text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
          {t('message.backToList')}
        </Link>
      </div>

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
        <Text as="p" tone="caption" className="text-danger px-4 pb-4 sm:px-6 sm:pb-6" role="alert">
          {apiError(capture.error)}
        </Text>
      )}
    </div>
  )
}
