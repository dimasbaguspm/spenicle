import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Account, Capture, Payee } from '@/shared/api/types'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { ActionBar } from '@/shared/ui/primitives/action-bar'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'
import { entryPostings, entryResolver, type EntryFormValues } from '@/shared/lib/entry-form'

import { useReviewCapture } from '../queries'
import { DraftFields } from './draft-fields'
import {
  draftChoices,
  draftDefaults,
  draftPrefill,
  parseDraft,
  type DraftRefs,
} from '../model/draft'
import type { CaptureSearch } from '../model/filters'
import { useDraftCopy, useSettledCopy } from '../copy'

export function DraftForm({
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
  refs: DraftRefs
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
  const choices = draftChoices(accounts, t)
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
