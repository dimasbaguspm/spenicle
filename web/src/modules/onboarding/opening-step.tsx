import { Plus, Trash2 } from 'lucide-react'

import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { List, ListItem } from '@/components/primitives/list'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'

import { emptyOpening, reamount, rekind, removeOpening, rename, type OpeningDraft } from './draft'
import { openingKinds } from './steps'

/**
 * What the ledger already holds, one row per account. A row that is named but amountless blocks the
 * step: an opening balance of "nothing" and a balance nobody typed are different answers.
 */
export function OpeningStep({
  drafts,
  currency,
  ready,
  onChange,
}: {
  drafts: readonly OpeningDraft[]
  currency: string
  ready: boolean
  onChange: (next: readonly OpeningDraft[]) => void
}) {
  const nextKey = drafts.reduce((highest, draft) => Math.max(highest, draft.key), 0) + 1

  return (
    <section className="space-y-4">
      <Text as="p" tone="muted" className="text-sm">
        What you already have, so the first balance is true. Leave this empty and the ledger starts
        at zero.
      </Text>

      {drafts.length === 0 ? (
        <Text as="p" tone="caption" className="text-text-faint">
          No accounts yet.
        </Text>
      ) : (
        <List className="space-y-3">
          {drafts.map((draft) => (
            <ListItem
              key={draft.key}
              className="border-border grid gap-3 rounded-md border p-3 sm:grid-cols-[1fr_9rem_9rem_auto]"
            >
              <Field label="Account">
                <TextInput
                  name={`account-${String(draft.key)}`}
                  placeholder="Cash, Card, Bank"
                  value={draft.name}
                  onChange={(event) => {
                    onChange(rename(drafts, draft.key, event.target.value))
                  }}
                />
              </Field>
              <Field label="Kind">
                <SelectInput
                  value={draft.kind}
                  options={openingKinds}
                  onChange={(next) => {
                    onChange(
                      rekind(drafts, draft.key, next === 'liability' ? 'liability' : 'asset'),
                    )
                  }}
                />
              </Field>
              <Field label={`Opening (${currency})`}>
                <TextInput
                  name={`amount-${String(draft.key)}`}
                  inputMode="decimal"
                  placeholder="0.00"
                  value={draft.amount}
                  onChange={(event) => {
                    onChange(reamount(drafts, draft.key, event.target.value))
                  }}
                />
              </Field>
              <div className="flex items-end">
                <Button
                  tone="quiet"
                  size="sm"
                  aria-label={`Remove ${draft.name === '' ? 'this account' : draft.name}`}
                  onClick={() => {
                    onChange(removeOpening(drafts, draft.key))
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </ListItem>
          ))}
        </List>
      )}

      <Button
        tone="quiet"
        size="sm"
        leadingIcon={Plus}
        onClick={() => {
          onChange([...drafts, emptyOpening(nextKey)])
        }}
      >
        Add an account
      </Button>

      {ready ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          Every account needs an amount. Write 0 if it holds nothing.
        </Text>
      )}

      <Text as="p" tone="caption" className="text-text-faint">
        A liability (a card, a loan) is money you owe: give it the amount outstanding and the ledger
        opens with the debt already in it.
      </Text>
    </section>
  )
}
