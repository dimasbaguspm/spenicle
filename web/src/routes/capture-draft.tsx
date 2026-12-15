import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Account, Capture, Payee } from '@/api/types'
import { Button, buttonStyles } from '@/components/primitives/button'
import { ActionBar } from '@/components/primitives/action-bar'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form } from '@/components/primitives/form'
import { useCaptures, useReviewCapture } from '@/hooks/queries/use-captures'
import { useMeta } from '@/hooks/queries/use-meta'
import { useSuggestion } from '@/hooks/queries/use-rules'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useMoney } from '@/hooks/use-money'
import { deeplink } from '@/lib/deeplink'
import { cn } from '@/lib/cn'
import { entryPostings } from '@/lib/entry-form'
import {
  DraftFields,
  draftChoices,
  draftDefaults,
  draftPrefill,
  draftRefs,
  entryResolver,
  matchPayee,
  parseDraft,
  useDraftCopy,
  useSettledCopy,
  type CaptureSearch,
  type EntryFormValues,
} from '@/modules'

/**
 * The review-entry step: every field SnapToJSON read, the saved payee/account/category the instance
 * could match, and one verb — Post entry. The queue stays beside it on a desk; on a phone it is
 * one screen with a sticky action row.
 */
export function CaptureDraftPage() {
  const { t } = useTranslation()
  const { ref } = useParams({ from: '/manage/captures/$ref/draft' })
  const search = useSearch({ from: '/manage/captures' })
  const held = useCaptures({ refs: ref, limit: 1 })
  const meta = useMeta()

  const capture = held.data?.captures[0]

  if (capture === undefined || meta.data === undefined) {
    return (
      <div className="p-4 sm:p-6">
        <div className="border-border bg-surface-sunken/50 rounded-lg border border-dashed p-5">
          <Text as="p" tone="muted">
            {t('capture.review.reading')}
          </Text>
        </div>
      </div>
    )
  }

  return (
    <DraftLoader
      captureRef={ref}
      capture={capture}
      accounts={meta.data.accounts}
      payees={meta.data.payees}
      search={search}
    />
  )
}

function DraftLoader({
  captureRef,
  capture,
  accounts,
  payees,
  search,
}: {
  captureRef: string
  capture: Capture
  accounts: readonly Account[]
  payees: readonly Payee[]
  search: CaptureSearch
}) {
  const { t } = useTranslation()
  const draft = parseDraft(capture.draft_json)
  const direction = draft?.income === true ? 'income' : 'expense'
  const matchedPayee = draft === undefined ? undefined : matchPayee(draft.merchant, payees)
  const text = draft?.merchant === undefined ? '' : draft.merchant.slice(0, 200)
  const asking = draft !== undefined && (matchedPayee !== undefined || text !== '')
  const suggestion = useSuggestion(
    asking
      ? {
          ...(matchedPayee === undefined ? {} : { payee_ref: matchedPayee.ref }),
          ...(text === '' ? {} : { text }),
          kind: direction,
        }
      : {},
  )

  if (asking && suggestion.isPending) {
    return <LoadingPane text={t('capture.draft.reading')} />
  }

  const refs = draftRefs({
    draft,
    payees,
    accounts,
    suggestion: suggestion.data,
  })
  const hints = {
    payee:
      refs.sources.payee === 'matched'
        ? t('capture.draft.fromPayee')
        : draft?.merchant === undefined || draft.merchant === ''
          ? undefined
          : t('capture.draft.noPayee'),
    account:
      refs.sources.account === 'payment'
        ? t('capture.draft.fromPayment', { method: draft?.paymentMethod ?? '' })
        : refs.sources.account === 'payeeDefault'
          ? t('capture.draft.fromPayeeAccount')
          : undefined,
    category:
      refs.sources.category === 'payeeDefault'
        ? t('capture.draft.fromPayeeCategory')
        : refs.sources.category === 'rule'
          ? t('capture.draft.fromRule')
          : refs.sources.category === 'fallback'
            ? t('capture.draft.fromFallback')
            : undefined,
  }

  return (
    <DraftForm
      captureRef={captureRef}
      capture={capture}
      accounts={accounts}
      payees={payees}
      refs={refs}
      hints={hints}
      search={search}
    />
  )
}

function LoadingPane({ text }: { text: string }) {
  return (
    <div className="p-4 sm:p-6">
      <div className="border-border bg-surface-sunken/50 rounded-lg border border-dashed p-5">
        <Text as="p" tone="muted">
          {text}
        </Text>
      </div>
    </div>
  )
}

function DraftForm({
  captureRef,
  capture,
  accounts,
  payees,
  refs,
  hints,
  search,
}: {
  captureRef: string
  capture: Capture
  accounts: readonly Account[]
  payees: readonly Payee[]
  refs: ReturnType<typeof draftRefs>
  hints: { payee?: string | undefined; account?: string | undefined; category?: string | undefined }
  search: CaptureSearch
}) {
  const { t } = useTranslation()
  const optionalError = useOptionalApiError()
  const money = useMoney()
  const navigate = useNavigate()
  const review = useReviewCapture()
  const draft = parseDraft(capture.draft_json)
  const copy = useDraftCopy(draft?.merchant)
  const settled = useSettledCopy(capture.status)

  const read = draftPrefill(draft, {
    currency: money.scale.currency,
    units: money.scale.units,
  })
  const choices = draftChoices(accounts)
  const defaults = draftDefaults({ read, rawText: capture.raw_text, refs })
  const { categoryOptions, accountOptions } = choices

  // the document's own total is only a reference when it is already in the instance's currency,
  // because a foreign figure at this scale would be a different number wearing the same digits
  const referenceTotal =
    draft !== undefined && (draft.currency === '' || draft.currency === money.scale.currency)
      ? draft.totalMinor
      : undefined

  const pending =
    capture.status === 'pending' || capture.status === 'duplicate' || capture.status === 'failed'

  if (!pending) {
    return (
      <div className="p-4 sm:p-6">
        <article className="mx-auto max-w-3xl space-y-5">
          <BackToCapture captureRef={captureRef} search={search} />
          <header className="border-border space-y-2 border-b pb-4">
            <Text as="p" tone="section">
              {t('capture.draft.crumb')}
            </Text>
            <h2 className="font-display text-text text-xl leading-tight font-semibold tracking-[-0.02em] sm:text-2xl">
              {settled.title}
            </h2>
            <Text as="p" tone="muted">
              {settled.subtitle}
            </Text>
          </header>
          <Panel pad="md">
            <Link
              {...deeplink.capture(captureRef)}
              search={search}
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('capture.review.backToCapture')}
            </Link>
          </Panel>
        </article>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6">
      <article className="mx-auto max-w-3xl space-y-5">
        <BackToCapture captureRef={captureRef} search={search} />

        <header className="border-border space-y-1.5 border-b pb-4">
          <Text as="p" tone="section">
            {t('capture.draft.crumb')}
          </Text>
          <h2 className="font-display text-text text-xl leading-tight font-semibold tracking-[-0.02em] sm:text-2xl">
            {copy.title}
          </h2>
          <Text as="p" tone="muted" className="leading-relaxed">
            {copy.subtitle}
          </Text>
        </header>

        <Panel pad="md">
          <Form<EntryFormValues>
            defaultValues={defaults}
            resolver={entryResolver}
            footer={
              <ActionBar
                className="border-border border-t pt-4"
                hint={
                  <Text as="p" tone="caption" className="text-text-muted">
                    {t('capture.draft.postingHint')}
                  </Text>
                }
              >
                <Link
                  to="/manage/captures/$ref"
                  params={{ ref: captureRef }}
                  search={search}
                  className={cn(buttonStyles({ tone: 'quiet', size: 'md' }))}
                >
                  {t('common.cancel')}
                </Link>
                <Button type="submit" loading={review.isPending} className="flex-1 sm:flex-none">
                  {t('capture.draft.postEntry')}
                </Button>
              </ActionBar>
            }
            onSubmit={(values) => {
              const income =
                accounts.find((row) => row.ref === values.lines[0]?.categoryRef)?.kind === 'income'

              review.mutate(
                {
                  ref: captureRef,
                  body: {
                    action: 'approve',
                    occurred_on: values.occurredOn,
                    currency: money.scale.currency,
                    note: values.note,
                    ...(values.payeeRef === '' ? {} : { payee_ref: values.payeeRef }),
                    postings: entryPostings(values, money.scale.units, income),
                  },
                },
                {
                  onSuccess: (result) => {
                    if ('entry' in result) {
                      void navigate({ to: '/ledger/$ref', params: { ref: result.entry.ref } })

                      return
                    }

                    void navigate({ to: '/manage/captures', search })
                  },
                },
              )
            }}
          >
            {(form) => (
              <DraftFields
                form={form}
                accounts={accounts}
                payees={payees}
                categoryOptions={categoryOptions}
                accountOptions={accountOptions}
                referenceTotalMinor={referenceTotal}
                scale={money.scale}
                error={optionalError(review.error)}
                hints={hints}
              />
            )}
          </Form>
        </Panel>
      </article>
    </div>
  )
}

function BackToCapture({ captureRef, search }: { captureRef: string; search: CaptureSearch }) {
  const { t } = useTranslation()

  return (
    <div className="lg:hidden">
      <Link
        to="/manage/captures/$ref"
        params={{ ref: captureRef }}
        search={search}
        className="text-text-muted hover:text-text focus-visible:ring-accent/40 inline-flex items-center gap-1.5 rounded text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
        {t('capture.review.backToCapture')}
      </Link>
    </div>
  )
}
