import { Link } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import { Facts } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { cn } from '@/shared/lib/cn'
import type { MailMessageDetail } from '@/shared/api/types'

type Moment = { label: string; at: string }

export function MessageDetails({
  data,
  captureRef,
}: {
  data: MailMessageDetail
  captureRef: string | undefined
}) {
  const { t } = useTranslation()

  return (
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
                  <span className="bg-accent size-1.5 shrink-0 rounded-full" aria-hidden="true" />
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
