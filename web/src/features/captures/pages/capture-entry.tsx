import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Panel } from '@/shared/ui/primitives/panel'
import { BreakpointDesktop } from '@/shared/ui/primitives/breakpoint'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Text } from '@/shared/ui/primitives/text'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { cn } from '@/shared/lib/cn'
import { entryPostings } from '@/shared/lib/entry-form'
import { scaleForCurrency } from '@/shared/lib/money'
import { useSuggestion } from '@/features/rules'
import { IntakeChooser, ManualEntry, type Mode } from '@/features/ledger'

import { useDraftCopy, useSettledCopy } from '../copy'
import { useCaptures, useReviewCapture } from '../queries'
import { draftDefaults, draftPrefill, draftRefs, matchPayee, parseDraft } from '../model/draft'
import { captureTitle } from '../model/row'

/**
 * The capture's review step lives on the new-entry route: the same composer, prefilled from the
 * rail's draft, and its Save entry approves the capture instead of posting a second entry.
 */
export function CaptureEntryPage({ captureRef }: { captureRef: string }) {
  const { t } = useTranslation()
  const optionalError = useOptionalApiError()
  const navigate = useNavigate()
  const held = useCaptures({ refs: captureRef, limit: 1 })
  const meta = useMeta()
  const money = useMoney()
  const review = useReviewCapture()

  const capture = held.data?.captures[0]
  const draft = parseDraft(capture?.draft_json)
  const copy = useDraftCopy({
    merchant: draft?.merchant,
    capture:
      capture === undefined ? undefined : { ref: captureRef, title: captureTitle(capture, t) },
  })
  const settled = useSettledCopy(capture?.status ?? '')
  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []
  const direction = draft?.income === true ? 'income' : 'expense'
  const matchedPayee = draft === undefined ? undefined : matchPayee(draft.merchant, payees)
  const text = draft?.merchant === undefined ? '' : draft.merchant.slice(0, 200)
  const pending =
    capture !== undefined &&
    (capture.status === 'pending' || capture.status === 'duplicate' || capture.status === 'failed')
  const asking = pending && draft !== undefined && (matchedPayee !== undefined || text !== '')
  const suggestion = useSuggestion(
    asking
      ? {
          ...(matchedPayee === undefined ? {} : { payee_ref: matchedPayee.ref }),
          ...(text === '' ? {} : { text }),
          kind: direction,
        }
      : {},
  )

  if (capture === undefined || meta.data === undefined || (asking && suggestion.isPending)) {
    return (
      <div className="space-y-6">
        <BackToCapture captureRef={captureRef} />
        <PageHeader {...copy} />
        <Panel pad="md">
          <Text
            as="p"
            tone={held.error === null ? 'muted' : 'caption'}
            role={held.error === null ? undefined : 'alert'}
            className={cn(held.error !== null && 'text-danger')}
          >
            {held.error === null ? t('capture.draft.reading') : optionalError(held.error)}
          </Text>
        </Panel>
      </div>
    )
  }

  if (!pending) {
    return (
      <div className="space-y-6">
        <BackToCapture captureRef={captureRef} />
        <PageHeader items={copy.items} title={settled.title} subtitle={settled.subtitle} />
        <Panel pad="md">
          <Link
            to="/manage/captures/$ref"
            params={{ ref: captureRef }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('capture.review.backToCapture')}
          </Link>
        </Panel>
      </div>
    )
  }

  const refs = draftRefs({
    draft,
    payees,
    accounts,
    suggestion: suggestion.data,
  })
  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const currencies = (meta.data?.currencies ?? []).map((row) => row.code)
  const read = draftPrefill(draft, {
    currency: money.scale.currency,
    units: money.scale.units,
    unitsOf,
    currencies,
  })
  const defaults = draftDefaults({
    read,
    rawText: capture.raw_text,
    refs,
    income: draft?.income === true,
    currency: money.scale.currency,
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
  const draftCurrency = draft?.currency ?? ''
  const draftSupported = draftCurrency === '' || currencies.includes(draftCurrency)
  const reference =
    draft !== undefined && draft.totalMinor !== '' && draftSupported
      ? {
          totalMinor: draft.totalMinor,
          scale: scaleForCurrency(draftCurrency || money.scale.currency, money.scale),
        }
      : undefined

  const pick = (next: Mode) => {
    if (next === 'manual') {
      return
    }

    void navigate({ to: '/ledger/new', search: { mode: next }, replace: true })
  }

  return (
    <div className="space-y-6">
      <BackToCapture captureRef={captureRef} />
      <PageHeader {...copy} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="min-w-0 space-y-3">
          <ManualEntry
            accounts={accounts}
            payees={payees}
            ready
            values={defaults}
            hints={hints}
            reference={reference}
            pending={review.isPending}
            error={optionalError(review.error)}
            onCancel={() => {
              void navigate({ to: '/manage/captures/$ref', params: { ref: captureRef } })
            }}
            onSubmit={(values) => {
              const selected = scaleForCurrency(
                values.currency || money.scale.currency,
                money.scale,
              )

              review.mutate(
                {
                  ref: captureRef,
                  body: {
                    action: 'approve',
                    occurred_on: values.occurredOn,
                    currency: selected.currency,
                    note: values.note,
                    ...(values.payeeRef === '' ? {} : { payee_ref: values.payeeRef }),
                    postings: entryPostings(values, selected.units),
                  },
                },
                {
                  onSuccess: (result) => {
                    if ('entry' in result) {
                      void navigate({ to: '/ledger/$ref', params: { ref: result.entry.ref } })

                      return
                    }

                    void navigate({ to: '/manage/captures/$ref', params: { ref: captureRef } })
                  },
                },
              )
            }}
          />
        </div>

        <BreakpointDesktop>
          <div className="space-y-2">
            <Text
              as="p"
              tone="caption"
              decoration="uppercase"
              className="text-text-faint tracking-[0.14em]"
            >
              {t('credential.anotherWay')}
            </Text>
            <IntakeChooser active="manual" onPick={pick} />
          </div>
        </BreakpointDesktop>
      </div>
    </div>
  )
}

function BackToCapture({ captureRef }: { captureRef: string }) {
  const { t } = useTranslation()

  return (
    <div className="lg:hidden">
      <Link
        to="/manage/captures/$ref"
        params={{ ref: captureRef }}
        className="text-text-muted hover:text-text focus-visible:ring-accent/40 inline-flex items-center gap-1.5 rounded text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
        {t('capture.review.backToCapture')}
      </Link>
    </div>
  )
}
