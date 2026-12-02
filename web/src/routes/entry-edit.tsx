import { useNavigate, useParams } from '@tanstack/react-router'
import { useApiError, useOptionalApiError } from '@/hooks/use-api-error'

import type { EntryPatch } from '@/api/types'
import { PageHeader } from '@/components/primitives/page-header'
import { Text } from '@/components/primitives/text'
import { useEntry, usePatchEntry } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees } from '@/hooks/queries/use-payees'
import { useMoney } from '@/hooks/use-money'
import { parseMoney } from '@/lib/money'
import { EntryEditForm, editDraft, useEditEntryCopy, type EntryEditValues } from '@/modules'

/**
 * One form for everything a client may change on an entry: the day, the words, the merchant and the
 * money. A save that leaves the postings where they were is written in place, and one that moves them
 * asks the API for a correction, so the page never decides which of the two happened.
 */
export function EntryEditPage() {
  const apiError = useApiError()
  const optionalError = useOptionalApiError()
  const { ref } = useParams({ from: '/ledger/$ref/edit' })
  const copy = useEditEntryCopy(ref)
  const navigate = useNavigate()
  const entry = useEntry(ref)
  const meta = useMeta()
  const payees = usePayees()
  const money = useMoney()
  const patch = usePatchEntry()

  // the form reads its defaults once, so it may only mount when the entry and the account index are
  // both here: a mount that raced the index showed an empty amount and no refs
  const row = entry.data !== undefined && meta.data !== undefined ? entry.data : undefined
  const draft = editDraft({
    entry: row,
    accounts: meta.data?.accounts ?? [],
    payees: payees.data?.payees ?? [],
    scale: money.scale,
  })

  const submit = (next: EntryEditValues) => {
    const body: EntryPatch = {
      note: next.note,
      occurred_on: next.occurredOn,
      payee_ref: next.payeeRef,
    }

    if (draft.editable) {
      const magnitude = parseMoney(next.amount, money.scale.units).toMinor()
      const size = BigInt(magnitude) < 0n ? -BigInt(magnitude) : BigInt(magnitude)
      // the direction is the entry's own: an income credits the category and debits the account
      const categoryMinor = draft.incoming ? -size : size

      body.postings = [
        { account_ref: next.accountRef, amount_minor: (-categoryMinor).toString() },
        { account_ref: next.categoryRef, amount_minor: categoryMinor.toString() },
      ]
    }

    patch.mutate(
      { ref, body },
      {
        // a correction answers its replacement, so the page follows the entry it wrote
        onSuccess: (saved) => {
          void navigate({ to: '/ledger/$ref', params: { ref: saved.ref } })
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {entry.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(entry.error)}
        </Text>
      )}

      {draft.values === undefined ? null : (
        <EntryEditForm
          values={draft.values}
          editable={draft.editable}
          currency={money.scale.currency}
          payeeOptions={draft.payeeOptions}
          moneyOptions={draft.moneyOptions}
          categoryOptions={draft.categoryOptions}
          error={optionalError(patch.error)}
          onSubmit={submit}
          onCancel={() => void navigate({ to: '/ledger/$ref', params: { ref } })}
        />
      )}
    </div>
  )
}
