import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/api/types'
import { Button, buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form } from '@/components/primitives/form'
import { useCaptures, useReviewCapture } from '@/hooks/queries/use-captures'
import { useMeta } from '@/hooks/queries/use-meta'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useMoney } from '@/hooks/use-money'
import { deeplink } from '@/lib/deeplink'
import { cn } from '@/lib/cn'
import { entryPostings } from '@/lib/entry-form'
import { entryResolver, useDraftCopy, useSettledCopy, type EntryFormValues } from '@/modules'
import { DraftFields } from '@/modules/capture/draft-fields'
import { draftChoices, draftDefaults, draftPrefill, parseDraft } from '@/modules/capture/draft'

/**
 * The draft page: what the rail read, in the form an entry is typed in, with every field it could
 * answer already filled. Confirming is the approval, so the queue has one decision and this page has
 * one verb; nothing here writes until it is pressed.
 */
export function CaptureDraftPage() {
  const { t } = useTranslation()
  const { ref } = useParams({ from: '/manage/captures/$ref/draft' })
  const held = useCaptures({ refs: ref, limit: 1 })
  const meta = useMeta()

  const capture = held.data?.captures[0]

  // the form is only mounted once the accounts and the currency are known: react-hook-form reads its
  // defaults once, so a form that mounted early would keep the guesses it made then
  if (capture === undefined || meta.data === undefined) {
    return (
      <Text as="p" tone="muted" className="p-5 sm:p-6">
        {t('capture.review.reading')}
      </Text>
    )
  }

  return (
    <DraftForm
      captureRef={ref}
      capture={capture}
      accounts={meta.data.accounts}
      payees={meta.data.payees}
    />
  )
}

function DraftForm({
  captureRef,
  capture,
  accounts,
  payees,
}: {
  captureRef: string
  capture: { draft_json?: string | undefined; raw_text?: string | undefined; status: string }
  accounts: readonly Account[]
  payees: readonly Payee[]
}) {
  const { t } = useTranslation()
  const optionalError = useOptionalApiError()
  const money = useMoney()
  const navigate = useNavigate()
  const review = useReviewCapture()
  const draftForCopy = parseDraft(capture.draft_json)
  const copy = useDraftCopy(draftForCopy?.merchant)
  const settled = useSettledCopy(capture.status)

  const draft = parseDraft(capture.draft_json)
  const read = draftPrefill(draft, {
    currency: money.scale.currency,
    units: money.scale.units,
  })
  const choices = draftChoices(accounts)
  const defaults = draftDefaults({ read, rawText: capture.raw_text })
  const { categoryOptions, accountOptions } = choices

  // the document's own total is only a reference when it is already in the instance's currency,
  // because a foreign figure at this scale would be a different number wearing the same digits
  const referenceTotal =
    draft !== undefined && (draft.currency === '' || draft.currency === money.scale.currency)
      ? draft.totalMinor
      : undefined

  const pending = capture.status === 'pending' || capture.status === 'duplicate'

  if (!pending) {
    return (
      <div className="space-y-6">
        <PageHeader {...settled} />
        <Panel pad="md">
          <Link
            {...deeplink.capture(captureRef)}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('capture.review.backToCapture')}
          </Link>
        </Panel>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel pad="md">
        <Form<EntryFormValues>
          defaultValues={defaults}
          resolver={entryResolver}
          footer={
            <div className="border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4">
              <Link
                {...deeplink.capture(captureRef)}
                className={cn(buttonStyles({ tone: 'quiet', size: 'md' }))}
              >
                {t('common.cancel')}
              </Link>
              <Button type="submit" loading={review.isPending}>
                {t('capture.review.draftIt')}
              </Button>
            </div>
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

                  void navigate({ to: '/manage/captures' })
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
            />
          )}
        </Form>
      </Panel>
    </div>
  )
}
