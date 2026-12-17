import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Download, Paperclip, RefreshCw } from 'lucide-react'

import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Skeleton } from '@/shared/ui/primitives/skeleton'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { cn } from '@/shared/lib/cn'
import { formatBytes } from '@/shared/lib/text'
import type { MailMessageDetail } from '@/shared/api/types'

import { messageStatus } from '../model/row'
import { MessageDetails } from './message-details'
import { SenderAvatar } from './sender-avatar'
import { StatusChip } from './status-chip'

/**
 * One mail in the reader: the words first, the status and the moves that follow from it beside
 * them, and the provider's bookkeeping under one fold. The list stays on screen at desk width, so
 * this is a pane rather than a page of its own.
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
      <div className="space-y-5 p-4 sm:p-6" aria-hidden="true">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    )
  }

  if (data === undefined) {
    return (
      <div className="p-4 sm:p-6">
        <div className="border-border bg-surface-sunken/50 rounded-lg border border-dashed p-5">
          <Text
            as="p"
            tone="muted"
            role={error === undefined ? undefined : 'alert'}
            className={cn(error !== undefined && 'text-danger')}
          >
            {error ?? t('intake.loading')}
          </Text>
        </div>
      </div>
    )
  }

  const status = messageStatus(
    {
      ref: data.ref,
      status: data.status,
      skip_reason: data.skip_reason,
    },
    t,
  )
  const capturable = (data.capture_ref ?? '') === '' && (data.body ?? '') !== ''
  const fromName = (data.from_name ?? '').trim()
  const fromAddress = data.from_address ?? ''
  const sender = fromName === '' ? fromAddress : fromName
  const subject =
    data.subject?.trim() === '' || data.subject === undefined
      ? t('message.noSubject')
      : data.subject
  const attachment = data.attachment
  const captureRef = data.capture_ref

  return (
    <div className="p-4 sm:p-6">
      <article className="mx-auto max-w-3xl space-y-6">
        {error === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {error}
          </Text>
        )}

        <header className="border-border space-y-4 border-b pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <StatusChip label={status.label} tone={status.tone} />
              {status.note === '' ? null : (
                <Text as="span" tone="caption" className="text-text-faint">
                  {status.note}
                </Text>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {capturable ? (
                <Button size="sm" loading={capturing} onClick={onCapture}>
                  {t('message.captureNow')}
                </Button>
              ) : null}
              {captureRef === undefined ? null : (
                <Link
                  {...deeplink.capture(captureRef)}
                  className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                >
                  {t('message.openCapture')}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
                </Link>
              )}
              <Button
                tone="quiet"
                size="sm"
                loading={rereading}
                leadingIcon={RefreshCw}
                onClick={onReread}
              >
                {t('intake.refresh')}
              </Button>
            </div>
          </div>

          <h2 className="font-display text-text text-xl leading-tight font-semibold tracking-[-0.02em] sm:text-2xl">
            {subject}
          </h2>

          <div className="flex items-start gap-3">
            <SenderAvatar name={fromName} address={fromAddress} className="size-10" />
            <div className="min-w-0 flex-1">
              <Text as="p" tone="body" className="truncate font-medium">
                {sender === '' ? '-' : sender}
              </Text>
              <Text as="p" tone="caption" className="text-text-faint truncate">
                {fromAddress === '' ? null : <span>{fromAddress}</span>}
                {fromAddress === '' ? null : ' · '}
                <span>{formatDate(data.received_at, DateFormat.Timestamp)}</span>
              </Text>
            </div>
          </div>
        </header>

        <section className="space-y-3">
          {data.content_purged_at === undefined ? null : (
            <div className="border-border bg-surface-sunken/60 rounded-lg border px-4 py-3">
              <Text as="p" tone="caption" className="text-text-muted">
                {t('intake.bodyPurged', {
                  date: formatDate(data.content_purged_at, DateFormat.Timestamp),
                })}
              </Text>
            </div>
          )}

          {data.body === '' ? (
            data.content_purged_at === undefined ? (
              <Text as="p" tone="caption" className="text-text-faint">
                {t('message.noBody')}
              </Text>
            ) : null
          ) : (
            <div className="text-text text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap">
              {data.body}
            </div>
          )}
        </section>

        {attachment === undefined || captureRef === undefined ? null : (
          <section className="border-border bg-surface-sunken/40 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="border-border bg-surface text-text-muted flex size-9 shrink-0 items-center justify-center rounded-md border">
                <Paperclip className="size-4" aria-hidden="true" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <Text as="p" tone="body" className="truncate font-medium">
                  {attachment.filename}
                </Text>
                <Text as="p" tone="caption" className="text-text-faint">
                  {attachment.content_type} · {formatBytes(attachment.bytes ?? 0)}
                </Text>
              </div>
            </div>
            <a
              href={`/api/captures/${captureRef}/artifact`}
              download
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Download className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('message.download')}
            </a>
          </section>
        )}

        <MessageDetails data={data} captureRef={captureRef} />
      </article>
    </div>
  )
}
