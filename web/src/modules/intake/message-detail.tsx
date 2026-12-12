import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link } from '@tanstack/react-router'

import { Button, buttonStyles } from '@/components/primitives/button'
import { Facts } from '@/components/primitives/facts'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { deeplink } from '@/lib/deeplink'
import { DateFormat, formatDate } from '@/lib/date'
import { cn } from '@/lib/cn'
import type { MailMessageDetail } from '@/api/types'

import { messageStatus } from './row'
import { StatusChip } from './status-chip'

type Moment = { label: string; at: string }

/**
 * One mail with nothing hidden: who sent it, what brought it in, the words the poll stored, the
 * document it carried, the moments it went through, and the two things a person can do about it.
 */
export function MessageDetail({
  data,
  loading,
  error,
  rereading,
  capturing,
  onReread,
  onCapture,
}: {
  data: MailMessageDetail | undefined
  loading: boolean
  error: string | undefined
  rereading: boolean
  capturing: boolean
  onReread: () => void
  onCapture: () => void
}) {
  const { t } = useTranslation()

  if (loading && data === undefined) {
    return (
      <Panel>
        <Text as="p" tone="muted" className="p-5 sm:p-6">
          {t('intake.loading')}
        </Text>
      </Panel>
    )
  }

  const status = messageStatus(
    {
      ref: data?.ref ?? '',
      status: data?.status,
      skip_reason: data?.skip_reason,
    },
    t,
  )
  const capturable = (data?.capture_ref ?? '') === '' && (data?.body ?? '') !== ''

  return (
    <div className="space-y-4">
      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}

      <Panel gap="3" pad="md">
        <Facts className="grid gap-y-2 text-sm">
          <Row label={t('message.from')} value={fromOf(data)} />
          <Row
            label={t('message.received')}
            value={formatDate(data?.received_at, DateFormat.Timestamp)}
          />
          <Row
            label={t('message.statusLabel')}
            value={
              <span className="inline-flex flex-wrap items-center justify-end gap-2">
                <StatusChip label={status.label} tone={status.tone} />
                {status.note === '' ? null : (
                  <Text as="span" tone="caption" className="text-text-faint">
                    {status.note}
                  </Text>
                )}
              </span>
            }
          />
          {data?.watch === undefined ? null : (
            <Row
              label={t('message.watch')}
              value={
                <span className="font-mono text-xs">
                  {data.watch.pattern}
                  {' · '}
                  {data.watch.kind === 'subject'
                    ? t('intake.kind.subject')
                    : t('intake.kind.sender')}
                </span>
              }
            />
          )}
          {data?.capture_ref === undefined ? null : (
            <Row
              label={t('message.capture')}
              value={
                <Link
                  {...deeplink.capture(data.capture_ref)}
                  className="text-accent font-mono text-xs underline-offset-4 hover:underline"
                >
                  {data.capture_ref.slice(0, 8)}
                </Link>
              }
            />
          )}
          {data?.last_error === undefined || data.last_error === '' ? null : (
            <Row
              label={t('message.lastError')}
              value={<span className="text-danger break-all">{data.last_error}</span>}
            />
          )}
          <Row label={t('message.handle')} value={data?.handle ?? ''} mono />
          <Row
            label={t('message.synced')}
            value={formatDate(data?.last_synced_at, DateFormat.Timestamp)}
          />
        </Facts>
      </Panel>

      <Panel gap="3" pad="md">
        <Text as="p" tone="section">
          {t('message.body')}
        </Text>

        {data?.content_purged_at === undefined ? null : (
          <Text as="p" tone="caption" className="text-text-muted">
            {t('intake.bodyPurged', {
              date: formatDate(data.content_purged_at, DateFormat.Timestamp),
            })}
          </Text>
        )}

        {data === undefined || data.body === '' ? (
          <Text as="p" tone="caption" className="text-text-faint">
            {t('message.noBody')}
          </Text>
        ) : (
          <p className="text-text max-h-96 overflow-auto text-sm whitespace-pre-line">
            {data.body}
          </p>
        )}
      </Panel>

      {data?.attachment === undefined ? null : (
        <Panel gap="3" pad="md">
          <Text as="p" tone="section">
            {t('message.attachment')}
          </Text>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <Text as="p" tone="body" className="truncate">
                {data.attachment.filename}
              </Text>
              <Text as="p" tone="caption" className="text-text-faint">
                {data.attachment.content_type} · {formatBytes(data.attachment.bytes ?? 0)}
              </Text>
            </div>
            <a
              href={`/api/captures/${data.capture_ref ?? ''}/artifact`}
              download
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              {t('message.download')}
            </a>
          </div>
        </Panel>
      )}

      <Panel gap="3" pad="md">
        <Text as="p" tone="section">
          {t('message.timeline.title')}
        </Text>
        <ol className="space-y-3">
          {momentsOf(data, t).map((moment) => (
            <li key={moment.label} className="flex items-baseline justify-between gap-3">
              <span className="flex items-baseline gap-2">
                <span className="bg-accent size-1.5 shrink-0 rounded-full" aria-hidden="true" />
                <Text as="span" tone="caption" className="text-text-muted">
                  {moment.label}
                </Text>
              </span>
              <span className="text-text-faint text-[0.6875rem]">
                {formatDate(moment.at, DateFormat.Timestamp)}
              </span>
            </li>
          ))}
        </ol>
      </Panel>

      <div className="flex flex-wrap gap-2">
        {capturable ? (
          <Button size="sm" loading={capturing} onClick={onCapture}>
            {t('message.captureNow')}
          </Button>
        ) : null}
        <Button tone="quiet" size="sm" loading={rereading} onClick={onReread}>
          {t('intake.refresh')}
        </Button>
      </div>
    </div>
  )
}

function momentsOf(data: MailMessageDetail | undefined, t: TFunction): Moment[] {
  if (data === undefined) {
    return []
  }

  const moments: Moment[] = [
    { label: t('message.timeline.received'), at: data.received_at ?? '' },
    { label: t('message.timeline.indexed'), at: data.observed_at ?? '' },
  ]

  if (data.capture_ref !== undefined) {
    moments.push({ label: t('message.timeline.captured'), at: data.observed_at ?? '' })
  }

  if (data.last_synced_at !== undefined) {
    moments.push({ label: t('message.timeline.read'), at: data.last_synced_at })
  }

  if (data.content_purged_at !== undefined) {
    moments.push({ label: t('message.timeline.purged'), at: data.content_purged_at })
  }

  return moments
}

function Row({
  label,
  value,
  mono = false,
}: {
  label: string
  value: React.ReactNode
  mono?: boolean | undefined
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <Text as="span" tone="caption" className="text-text-faint">
        {label}
      </Text>
      <span className={cn('text-text min-w-0 text-right text-sm', mono && 'font-mono text-xs')}>
        {value}
      </span>
    </div>
  )
}

function fromOf(data: MailMessageDetail | undefined): string {
  if (data === undefined) {
    return ''
  }

  const address = data.from_address ?? ''

  return data.from_name === undefined || data.from_name === ''
    ? address
    : `${data.from_name} <${address}>`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${String(bytes)} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
