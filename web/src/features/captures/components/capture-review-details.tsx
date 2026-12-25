import { Link } from '@tanstack/react-router'
import { ChevronDown, Repeat } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { AuditRow, Capture } from '@/shared/api/types'
import { EntryTimeline } from '@/features/audit'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import { captureTimeline } from '../model/timeline'
import { CaptureDetails } from './review-panels'

export type ReviewLink = {
  to: '/ledger/$ref' | '/manage/recurring/$ref'
  ref: string
  label: string
}

export function CaptureReviewDetails({
  capture,
  audit,
  links,
  prefill,
}: {
  capture: Capture
  audit: readonly AuditRow[]
  links: readonly ReviewLink[]
  prefill:
    | { payee?: string; account?: string; category?: string; amount?: string; currency?: string }
    | undefined
}) {
  const { t } = useTranslation()

  return (
    <details className="group border-border rounded-lg border">
      <summary className="text-text-muted hover:text-text flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 transition-colors [&::-webkit-details-marker]:hidden">
        <Text as="span" tone="section">
          {t('capture.review.detailsFold')}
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
            {t('capture.details.eyebrow')}
          </Text>
          <CaptureDetails capture={capture} />
        </div>

        <div className="space-y-3">
          <Text as="p" tone="section">
            {t('capture.review.whatHappened')}
          </Text>
          <EntryTimeline rows={captureTimeline([...audit], capture, t)} />
        </div>
      </div>

      {links.length === 0 && prefill === undefined ? null : (
        <div className="border-border space-y-2 border-t p-4">
          <Text as="p" tone="section">
            {t('capture.review.related')}
          </Text>
          <div className="flex flex-wrap items-center gap-2">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                params={{ ref: link.ref }}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                {link.label}
              </Link>
            ))}
            {prefill === undefined ? null : (
              <Link
                to="/manage/recurring/new"
                search={prefill}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                <Repeat className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
                {t('capture.review.makeRecurring')}
              </Link>
            )}
          </div>
        </div>
      )}
    </details>
  )
}
