import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, ChevronDown, Download, Paperclip, RefreshCw } from 'lucide-react'

import { Button, buttonStyles } from '@/components/primitives/button'
import { Facts } from '@/components/primitives/facts'
import { Skeleton } from '@/components/primitives/skeleton'
import { Text } from '@/components/primitives/text'
import { deeplink } from '@/lib/deeplink'
import { DateFormat, formatDate } from '@/lib/date'
import { cn } from '@/lib/cn'
import { formatBytes } from '@/lib/text'
import type { MailMessageDetail } from '@/api/types'

import { messageStatus } from './row'
import { SenderAvatar } from './sender-avatar'
import { StatusChip } from './status-chip'

type Moment = { label: string; at: string }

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

        <details className="group border-border rounded-lg border">
          <summary className="text-text-muted hover:text-text flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 transition-colors [&::-webkit-details-marker]:hidden">
            <Text as="span" tone="section">
              {t('message.details')}
            </Text>
            <ChevronDown
              className="size-4 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
              strokeWidth={1.75}
            />
          </summary>

          <div className="border-border grid gap-6 border-t p-4 sm:grid-cols-2">
            <div className="space-y-3">
              <Text as="p" tone="section">
                {t('message.facts')}
              </Text>
              <Facts className="space-y-2.5 text-sm">
                {data.watch === undefined ? null : (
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
                {captureRef === undefined ? null : (
                  <Row
                    label={t('message.capture')}
                    value={
                      <Link
                        {...deeplink.capture(captureRef)}
                        className="text-accent font-mono text-xs underline-offset-4 hover:underline"
                      >
                        {captureRef.slice(0, 8)}
                      </Link>
                    }
                  />
                )}
                {data.last_error === undefined || data.last_error === '' ? null : (
                  <Row
                    label={t('message.lastError')}
                    value={<span className="text-danger break-all">{data.last_error}</span>}
                  />
                )}
                <Row label={t('message.handle')} value={data.handle ?? ''} mono />
                <Row label={t('message.attempts')} value={String(data.attempts ?? 0)} />
                {data.last_synced_at === undefined ? null : (
                  <Row
                    label={t('message.synced')}
                    value={formatDate(data.last_synced_at, DateFormat.Timestamp)}
                  />
                )}
              </Facts>
            </div>

            <div className="space-y-3">
              <Text as="p" tone="section">
                {t('message.timeline.title')}
              </Text>
              <ol className="space-y-3">
                {momentsOf(data, t).map((moment) => (
                  <li key={moment.label} className="flex items-baseline justify-between gap-3">
                    <span className="flex items-baseline gap-2">
                      <span
                        className="bg-accent size-1.5 shrink-0 rounded-full"
                        aria-hidden="true"
                      />
                      <Text as="span" tone="caption" className="text-text-muted">
                        {moment.label}
                      </Text>
                    </span>
                    <span className="text-text-faint font-mono text-[0.6875rem]">
                      {formatDate(moment.at, DateFormat.Timestamp)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </details>
      </article>
    </div>
  )
}

function momentsOf(data: MailMessageDetail, t: TFunction): Moment[] {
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
      <span
        className={cn(
          'text-text min-w-0 text-right text-xs sm:text-sm',
          mono && 'font-mono text-xs',
        )}
      >
        {value}
      </span>
    </div>
  )
}
