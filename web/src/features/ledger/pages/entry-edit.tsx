import { useNavigate, useParams } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useApiError, useOptionalApiError } from '@/shared/hooks/use-api-error'

import type { EntryPatch } from '@/shared/api/types'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Text } from '@/shared/ui/primitives/text'
import { useEntry, usePatchEntry } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePayees } from '@/features/payees'
import { useMoney } from '@/shared/hooks/use-money'
import { entryPostings } from '@/shared/lib/entry-form'
import { EntryEditForm } from '../components/edit-form'
import { editDraft, type EntryEditValues } from '../model/edit'
import { useEditEntryCopy } from '../copy'

/**
 * One form for everything a client may change on an entry: the day, the words, the merchant and the
 * money. A save that leaves the postings where they were is written in place, and one that moves them
 * asks the API for a correction, so the page never decides which of the two happened.
 */
export function EntryEditPage() {
  const { t } = useTranslation()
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
    t,
  })

  const submit = (next: EntryEditValues) => {
    const body: EntryPatch = {
      note: next.note,
      occurred_on: next.occurredOn,
      payee_ref: next.payeeRef,
    }

    if (draft.editable) {
      body.postings = entryPostings(next, money.scale.units, draft.incoming)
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
          payeeOptions={draft.payeeOptions}
          moneyOptions={draft.moneyOptions}
          categoryOptions={draft.categoryOptions}
          scale={money.scale}
          error={optionalError(patch.error)}
          onSubmit={submit}
          onCancel={() => void navigate({ to: '/ledger/$ref', params: { ref } })}
        />
      )}
    </div>
  )
}
