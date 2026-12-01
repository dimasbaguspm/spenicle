import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'

import type { Account, Payee } from '@/api/types'
import { Button, buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form } from '@/components/ui/form'
import { useCaptures, useReviewCapture } from '@/hooks/queries/use-captures'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { parseMoney } from '@/lib/money'
import {
  emptyEntryForm,
  entryResolver,
  isCategoryKind,
  isMoneyKind,
  type EntryFormValues,
} from '@/modules'
import { DraftFields } from '@/modules/capture/draft-fields'
import { draftPrefill, parseDraft } from '@/modules/capture/draft'

/**
 * The draft page: what the rail read, in the form an entry is typed in, with every field it could
 * answer already filled. Confirming is the approval, so the queue has one decision and this page has
 * one verb; nothing here writes until it is pressed.
 */
export function CaptureDraftPage() {
  const { ref } = useParams({ from: '/manage/captures/$ref/draft' })
  const held = useCaptures({ refs: ref, limit: 1 })
  const meta = useMeta()

  const capture = held.data?.captures[0]

  // the form is only mounted once the accounts and the currency are known: react-hook-form reads its
  // defaults once, so a form that mounted early would keep the guesses it made then
  if (capture === undefined || meta.data === undefined) {
    return (
      <Text as="p" tone="muted" className="p-5 sm:p-6">
        Reading the capture.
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
  const money = useMoney()
  const navigate = useNavigate()
  const review = useReviewCapture()

  const draft = parseDraft(capture.draft_json)
  const read = draftPrefill(draft, {
    accounts,
    payees,
    currency: money.scale.currency,
    units: money.scale.units,
  })
  const categoryOptions = accounts
    .filter((account) => isCategoryKind(account.kind) && !account.archived)
    .map((account) => ({ label: account.name, value: account.ref }))
  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind) && !account.archived)
    .map((account) => ({ label: `${account.name} (${account.kind})`, value: account.ref }))

  const incomeRef = accounts.find((account) => account.kind === 'income')?.ref
  const defaults = {
    ...emptyEntryForm(undefined, {
      accountRef: accountOptions[0]?.value,
      categoryRef: draft?.income === true ? incomeRef : categoryOptions[0]?.value,
    }),
    ...read,
    ...(draft?.income === true && incomeRef !== undefined ? { categoryRef: incomeRef } : {}),
    ...(read.note === undefined ? { note: capture.raw_text ?? '' } : {}),
  }

  const pending = capture.status === 'pending' || capture.status === 'duplicate'

  if (!pending) {
    return (
      <div className="space-y-6">
        <PageHeader
          items={[
            { label: 'Manage', to: '/manage' },
            { label: 'Captures', to: '/manage/captures' },
          ]}
          title="This capture is settled"
          subtitle={`It is ${capture.status}, so there is nothing left to confirm.`}
        />
        <Panel pad="md">
          <Link
            to="/manage/captures/$ref"
            params={{ ref: captureRef }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
            Back to the capture
          </Link>
        </Panel>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        items={[
          { label: 'Manage', to: '/manage' },
          { label: 'Captures', to: '/manage/captures' },
          { label: 'Draft' },
        ]}
        title={
          draft?.merchant === undefined || draft.merchant === '' ? 'The draft' : draft.merchant
        }
        subtitle="Every field the rail could answer is filled. Confirm writes the entry, and approving is the only thing that does."
      />

      <Panel pad="md">
        <Form<EntryFormValues>
          defaultValues={defaults}
          resolver={entryResolver}
          footer={
            <div className="border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4">
              <Link
                to="/manage/captures/$ref"
                params={{ ref: captureRef }}
                className={cn(buttonStyles({ tone: 'quiet', size: 'md' }))}
              >
                Cancel
              </Link>
              <Button type="submit" loading={review.isPending}>
                Confirm
              </Button>
            </div>
          }
          onSubmit={(values) => {
            const amount = parseMoney(values.amount, money.scale.units)

            if (amount.sign() === 0) {
              return
            }

            const income = accounts.find((row) => row.ref === values.categoryRef)?.kind === 'income'
            const signed = income ? amount : amount.negate()

            review.mutate(
              {
                ref: captureRef,
                body: {
                  action: 'approve',
                  occurred_on: values.occurredOn,
                  currency: money.scale.currency,
                  note: values.note,
                  ...(values.payeeRef === '' ? {} : { payee_ref: values.payeeRef }),
                  postings: [
                    { account_ref: values.accountRef, amount_minor: signed.toMinor() },
                    { account_ref: values.categoryRef, amount_minor: signed.negate().toMinor() },
                  ],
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
              error={review.error?.message}
            />
          )}
        </Form>
      </Panel>
    </div>
  )
}
