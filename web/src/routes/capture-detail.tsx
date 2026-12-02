import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Repeat } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Capture } from '@/api/types'
import { buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { ActionBar } from '@/components/primitives/action-bar'
import { Text } from '@/components/primitives/text'
import { useEntityAudit } from '@/hooks/queries/use-audit'
import {
  useCaptureArtifactURL,
  useCaptures,
  useReviewCapture,
  useSaveArtifact,
} from '@/hooks/queries/use-captures'
import { useEntry } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { draftFacts, parseDraft } from '@/modules/capture/draft'
import {
  CaptureDetails,
  CaptureSource,
  RejectDialog,
  EntryTimeline,
  ReadPanel,
  captureTimeline,
  recurringPrefill,
  useReviewCopy,
} from '@/modules'

/**
 * One capture, as a page: what arrived and what the rail read about it, then the two things a person
 * can do with it. Confirming happens on the draft page, where the form is, so this screen stays a
 * reading surface and the queue has one decision instead of a form pre-filled on a guess.
 */
export function CaptureReviewPage() {
  const { t } = useTranslation()
  const optionalError = useOptionalApiError()
  const { ref } = useParams({ from: '/manage/captures/$ref' })
  const held = useCaptures({ refs: ref, limit: 1 })
  const meta = useMeta()
  const money = useMoney()

  const navigate = useNavigate({ from: '/manage/captures/$ref' })
  const save = useSaveArtifact()
  const review = useReviewCapture()

  const capture = held.data?.captures[0]
  // a dictation or something typed has no document, and no query would find one: the artifact is
  // fetched once the capture says what arrived, never before
  const artifact = useCaptureArtifactURL(ref, capture !== undefined && capture.kind !== 'manual')
  const draft = parseDraft(capture?.draft_json)
  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const facts = draftFacts(draft, unitsOf, money.scale.currency, t)

  // an approved capture points at the entry it wrote: that entry is what a schedule starts from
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

  const pending = capture?.status === 'pending' || capture?.status === 'duplicate'
  const opening =
    (capture?.raw_text ?? '')
      .split('\n')
      .find((line) => line.trim() !== '')
      ?.trim() ?? ''
  const title =
    draft?.merchant !== undefined && draft.merchant !== ''
      ? draft.merchant
      : opening === ''
        ? `A ${capture?.kind ?? 'capture'}`
        : opening

  return (
    <div className="space-y-6">
      <PageHeader
        {...useReviewCopy({
          title,
          extractionError: capture?.extraction_error,
          pending,
          status: capture?.status ?? '',
        })}
      />

      {held.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {optionalError(held.error)}
        </Text>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="space-y-4">
          {capture === undefined ? null : (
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
          )}

          {draft === undefined ? null : (
            <ReadPanel draft={draft} facts={facts} raw={capture?.draft_json} />
          )}

          {capture?.status === undefined ? null : pending ? null : (
            <Panel pad="md">
              <div className="space-y-2">
                <Text as="p" tone="section">
                  {t('capture.review.settledSection')}
                </Text>
                <Text as="p" tone="muted">
                  {t('capture.review.isStatusShort', { status: capture.status })}{' '}
                  {capture.resolved_entry_ref === undefined
                    ? t('capture.review.postedNothing')
                    : t('capture.review.postedEntry')}
                </Text>
              </div>
            </Panel>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24">
          <CaptureDetails capture={capture} />

          <Panel>
            <div className="border-border border-b px-5 py-4">
              <Text as="p" tone="section">
                {t('capture.review.whatHappened')}
              </Text>
            </div>
            <CaptureTimeline capture={capture} />
          </Panel>

          {links.length === 0 && prefill === undefined ? null : (
            <Panel pad="md">
              <PanelHead eyebrow={t('capture.review.related')} />
              <nav className="flex flex-col items-start gap-2 pt-3">
                {links.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    params={{ ref: link.ref }}
                    className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
                  >
                    {link.label}
                  </Link>
                ))}
                {prefill === undefined ? null : (
                  <Link
                    to="/manage/recurring/new"
                    search={prefill}
                    className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
                  >
                    <Repeat className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
                    {t('capture.review.makeRecurring')}
                  </Link>
                )}
              </nav>
            </Panel>
          )}
        </aside>
      </div>

      {pending ? (
        <ActionBar
          bleed
          hint={
            <Text as="p" tone="caption" className="text-text-muted">
              {t('capture.review.nothingWritten')}
            </Text>
          }
        >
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
                    void navigate({ to: '/manage/captures' })
                  },
                },
              )
            }}
          />
          <Link
            to="/manage/captures/$ref/draft"
            params={{ ref }}
            className={cn(buttonStyles({ tone: 'primary', size: 'md' }))}
          >
            {t('capture.review.draftIt')}
          </Link>
        </ActionBar>
      ) : null}
    </div>
  )
}

/** Rejecting is a decision, so it asks first: the reason is optional, the confirmation is not. */
/** The row's own facts, in the rail: what it is, who read it, and how to find it again. */
/** The journal's side of the story: when it arrived, when the rail was asked, who decided. */
function CaptureTimeline({ capture }: { capture: Capture | undefined }) {
  const audit = useEntityAudit('capture', capture?.ref ?? '')

  return (
    <EntryTimeline rows={captureTimeline(audit.data?.audit ?? [], capture, useTranslation().t)} />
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
