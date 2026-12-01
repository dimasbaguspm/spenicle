import { X } from 'lucide-react'

import type { Account, Payee } from '@/api/types'
import { Text } from '@/components/primitives/text'
import { accountName } from '@/lib/account'

import type { EntrySearch } from './filters'

/** One shared empty list: a fresh `[]` on every render would break equality. */
const none: readonly (keyof EntrySearch)[] = []

type Chip = {
  key: keyof EntrySearch
  label: string
}

/** A list reads as one name when it holds one, and as a count when it holds more. */
function names(list: string, accounts: readonly Account[], fallback: string): string {
  const refs = list.split(',')

  if (refs.length === 1) {
    return accountName(accounts.find((row) => row.ref === refs[0]))
  }

  return `${String(refs.length)} ${fallback}s`
}

/** The applied filter, said out loud: each chip is one field, and it can be taken back. */
function chipsOf(
  value: EntrySearch,
  accounts: readonly Account[],
  payees: readonly Payee[],
): Chip[] {
  const chips: Chip[] = []

  if (value.from !== undefined) {
    chips.push({ key: 'from', label: `From ${value.from}` })
  }

  if (value.to !== undefined) {
    chips.push({ key: 'to', label: `To ${value.to}` })
  }

  if (value.account !== undefined) {
    chips.push({ key: 'account', label: names(value.account, accounts, 'account') })
  }

  if (value.category !== undefined) {
    chips.push({ key: 'category', label: names(value.category, accounts, 'category') })
  }

  if (value.payee !== undefined) {
    const refs = value.payee.split(',')
    const named = refs.map((ref) => payees.find((row) => row.ref === ref)?.name ?? 'payee')

    chips.push({
      key: 'payee',
      label: named.length === 1 ? (named[0] ?? 'payee') : `${String(named.length)} payees`,
    })
  }

  if (value.q !== undefined) {
    chips.push({ key: 'q', label: `"${value.q}"` })
  }

  if (value.refs !== undefined) {
    const refs = value.refs.split(',').filter((ref) => ref !== '')
    chips.push({
      key: 'refs',
      label: refs.length === 1 ? `Ref ${refs[0] ?? ''}` : `${String(refs.length)} refs`,
    })
  }

  if (value.reversed !== undefined) {
    chips.push({
      key: 'reversed',
      label: value.reversed === 'true' ? 'Reversed only' : 'Reversed and live',
    })
  }

  if (value.reconciled !== undefined) {
    chips.push({
      key: 'reconciled',
      label: value.reconciled === 'true' ? 'Reconciled only' : 'Hide reconciled',
    })
  }

  return chips
}

export function EntryFilterChips({
  value,
  accounts,
  payees,
  hidden = none,
  onDismiss,
  onClearAll,
}: {
  value: EntrySearch
  accounts: readonly Account[]
  payees: readonly Payee[]
  /** the dimensions this page pins: the page is the filter, so it is not a chip to dismiss */
  hidden?: readonly (keyof EntrySearch)[] | undefined
  onDismiss: (key: keyof EntrySearch) => void
  onClearAll: () => void
}) {
  const chips = chipsOf(value, accounts, payees).filter((chip) => !hidden.includes(chip.key))

  if (chips.length === 0) {
    return null
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => {
            onDismiss(chip.key)
          }}
          className="border-border text-text-muted hover:border-border-strong hover:text-text inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors"
        >
          {chip.label}
          <X className="size-3" aria-hidden="true" strokeWidth={2} />
        </button>
      ))}
      <Text as="span" tone="caption" className="text-text-faint ml-1">
        {chips.length === 1 ? '1 filter' : `${String(chips.length)} filters`}
      </Text>
      <button
        type="button"
        onClick={onClearAll}
        className="text-text-faint hover:text-danger ml-auto text-xs underline underline-offset-4"
      >
        Remove all
      </button>
    </div>
  )
}
