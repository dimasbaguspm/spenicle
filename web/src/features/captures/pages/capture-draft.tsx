import { useParams, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { Account, Capture, Payee } from '@/shared/api/types'
import { Text } from '@/shared/ui/primitives/text'
import { useCaptures } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { useSuggestion } from '@/features/rules'
import { draftRefs, matchPayee, parseDraft } from '../model/draft'
import type { CaptureSearch } from '../model/filters'
import { DraftForm } from '../components/capture-draft-form'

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
