import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { useEntityAudit } from '@/features/audit'
import { useCaptureArtifactURL, useCaptures, useReviewCapture, useSaveArtifact } from '../queries'
import { useEntry } from '@/features/ledger'
import { useMeta } from '@/shared/hooks/use-meta'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { cn } from '@/shared/lib/cn'
import { absent } from '@/shared/lib/text'
import { ReadPanel } from '../components/review-panels'
import { CaptureKindIcon } from '../components/kind-icon'
import { CaptureSource } from '../components/source-panel'
import { CaptureStatusChip } from '../components/status-chip'
import { RejectDialog } from '../components/reject-dialog'
import { captureKindLabel } from '../model/row'
import { captureNeedsReview, captureStatus } from '../model/status'
import { draftFacts, parseDraft } from '../model/draft'
import { CaptureReviewDetails } from '../components/capture-review-details'
import { recurringPrefill } from '@/features/recurring'

/**
 * One capture in the review pane: what arrived first, what SnapToJSON read second, and one clear
 * way forward — review the prefilled entry or reject. Provider refs and the journal sit folded
 * underneath, and the queue stays beside it on a desk.
 */
export function CaptureReviewPage() {
  const { t } = useTranslation()
  const optionalError = useOptionalApiError()
  const { ref } = useParams({ from: '/manage/captures/$ref' })
  const search = useSearch({ from: '/manage/captures' })
  const held = useCaptures({ refs: ref, limit: 1 })
  const audit = useEntityAudit('capture', ref)
  const meta = useMeta()
  const money = useMoney()
  const navigate = useNavigate()
  const save = useSaveArtifact()
  const review = useReviewCapture()

  const capture = held.data?.captures[0]
  const artifact = useCaptureArtifactURL(ref, capture !== undefined && capture.kind !== 'manual')
  const draft = parseDraft(capture?.draft_json)
  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const facts = draftFacts(draft, unitsOf, money.scale.currency, t)

  const settled = useEntry(capture?.resolved_entry_ref ?? '')
  const prefill = recurringPrefill(settled.data, meta.data?.accounts ?? [], money.scale)

  const links: { to: '/ledger/$ref' | '/manage/recurring/$ref'; ref: string; label: string }[] = []

  if ((capture?.resolved_entry_ref ?? '') !== '') {
    links.push({
      to: '/ledger/$ref',
      ref: capture?.resolved_entry_ref ?? '',
      label: t('capture.review.wroteEntry'),
    })
  }

  const ruleRef = ruleRefOf(capture?.draft_json)

  if (ruleRef !== '') {
    links.push({
      to: '/manage/recurring/$ref',
      ref: ruleRef,
      label: t('capture.review.queuedBy'),
    })
  }

  if (capture === undefined) {
    return (
      <div className="p-4 sm:p-6">
        <div className="border-border bg-surface-sunken/50 rounded-lg border border-dashed p-5">
          <Text
            as="p"
            tone="muted"
            role={held.error === null ? undefined : 'alert'}
            className={cn(held.error !== null && 'text-danger')}
          >
            {held.error === null ? t('capture.review.reading') : optionalError(held.error)}
          </Text>
        </div>
      </div>
    )
  }

  const status = captureStatus(capture.status, t)
  const actionable = captureNeedsReview.has(capture.status)
  const extracting = capture.status === 'extracting'
  const opening =
    (capture.raw_text ?? '')
      .split('\n')
      .find((line) => line.trim() !== '')
      ?.trim() ?? ''
  const title =
    draft?.merchant !== undefined && draft.merchant !== ''
      ? draft.merchant
      : opening === ''
        ? t('capture.row.untitled', {
            kind:
              captureKindLabel(capture.kind, t) === absent
                ? t('capture.timeline.capture')
                : captureKindLabel(capture.kind, t),
          })
        : opening
  const actionLabel =
    capture.status === 'failed'
      ? t('capture.review.enterManually')
      : t('capture.review.reviewEntry')
  const approveLink = (
    <Link
      to="/manage/captures/$ref/draft"
      params={{ ref }}
      search={search}
      className={cn(buttonStyles({ tone: 'primary', size: 'md' }))}
    >
      {actionLabel}
    </Link>
  )
  const rejectDialog = (
    <RejectDialog
      pending={review.isPending}
      error={optionalError(review.error)}
      onReject={(reason) => {
        review.mutate(
          {
            ref,
            body: {
              action: 'reject',
              ...(reason === '' ? {} : { reason }),
            },
          },
          {
            onSuccess: () => {
              void navigate({ to: '/manage/captures', search })
            },
          },
        )
      }}
    />
  )

  return (
    <div>
      <div className="p-4 sm:p-6">
        <article className="mx-auto max-w-3xl space-y-5">
          <div className="lg:hidden">
            <Link
              to="/manage/captures"
              search={search}
              className="text-text-muted hover:text-text focus-visible:ring-accent/40 inline-flex items-center gap-1.5 rounded text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('capture.review.backToQueue')}
            </Link>
          </div>

          {held.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger" role="alert">
              {optionalError(held.error)}
            </Text>
          )}

          <header className="border-border space-y-3 border-b pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                <CaptureStatusChip label={status.label} tone={status.tone} />
                {status.note === '' ? null : (
                  <Text as="span" tone="caption" className="text-text-faint">
                    {status.note}
                  </Text>
                )}
              </div>

              {actionable ? (
                <div className="flex shrink-0 items-center gap-2">
                  {rejectDialog}
                  {approveLink}
                </div>
              ) : null}
            </div>

            <h2 className="font-display text-text text-xl leading-tight font-semibold tracking-[-0.02em] sm:text-2xl">
              {title}
            </h2>

            <div className="text-text-faint flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <CaptureKindIcon kind={capture.kind} className="size-7 rounded-md" />
              <span className="uppercase tracking-[0.08em]">
                {captureKindLabel(capture.kind, t)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatDate(capture.received_at, DateFormat.Timestamp)}</span>
            </div>
          </header>

          <CaptureSource
            url={artifact.data}
            saving={save.isPending}
            error={optionalError(save.error)}
            onSave={() => {
              save.mutate(ref)
            }}
            kind={capture.kind}
            receivedAt={capture.received_at}
            rail={capture.extraction_rail}
            model={capture.extraction_model}
            text={capture.raw_text}
          />

          {draft === undefined ? (
            extracting ? (
              <section className="border-info/40 bg-info/10 rounded-lg border p-4">
                <Text as="p" tone="body" className="font-medium">
                  {t('capture.review.stillReadingTitle')}
                </Text>
                <Text as="p" tone="caption" className="text-text-muted mt-1">
                  {t('capture.review.stillReading')}
                </Text>
              </section>
            ) : capture.status === 'failed' ? (
              <section className="border-danger/40 bg-danger/10 rounded-lg border p-4">
                <Text as="p" tone="body" className="font-medium">
                  {t('capture.review.couldNotReadTitle')}
                </Text>
                <Text as="p" tone="caption" className="text-text-muted mt-1">
                  {capture.extraction_error === undefined || capture.extraction_error === ''
                    ? t('capture.review.couldNotReadBody')
                    : t('capture.review.railFailed', { error: capture.extraction_error })}
                </Text>
              </section>
            ) : null
          ) : (
            <ReadPanel draft={draft} facts={facts} raw={capture.draft_json} />
          )}

          {!actionable && !extracting ? (
            <section className="border-border bg-surface-sunken/50 space-y-1 rounded-lg border p-4">
              <Text as="p" tone="section">
                {t('capture.review.settledSection')}
              </Text>
              <Text as="p" tone="body" className="text-sm">
                {t('capture.review.isStatusShort', { status: status.label })}{' '}
                {capture.resolved_entry_ref === undefined
                  ? t('capture.review.postedNothing')
                  : t('capture.review.postedEntry')}
              </Text>
            </section>
          ) : null}

          <CaptureReviewDetails
            capture={capture}
            audit={audit.data?.audit ?? []}
            links={links}
            prefill={prefill}
          />
        </article>
      </div>
    </div>
  )
}

function ruleRefOf(draft: string | undefined): string {
  if (draft === undefined || draft === '') {
    return ''
  }

  try {
    const parsed = JSON.parse(draft) as { recurring_rule_ref?: unknown }
    const ref = parsed.recurring_rule_ref

    return typeof ref === 'string' ? ref : ''
  } catch {
    return ''
  }
}
