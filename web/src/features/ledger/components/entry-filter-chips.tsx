import type { TFunction } from 'i18next'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/shared/api/types'
import { Text } from '@/shared/ui/primitives/text'
import { accountName } from '@/shared/lib/account'

import type { EntrySearch } from '../model/filters'

/** One shared empty list: a fresh `[]` on every render would break equality. */
const none: readonly (keyof EntrySearch)[] = []

type Chip = {
  key: keyof EntrySearch
  label: string
}

/** A list reads as one name when it holds one, and as a count when it holds more. */
function countOf(t: TFunction, count: number, noun: 'accounts' | 'categories' | 'payees'): string {
  return noun === 'accounts'
    ? t('entry.filters.accounts', { count })
    : noun === 'categories'
      ? t('entry.filters.categories', { count })
      : t('entry.filters.payees', { count })
}

/** The applied filter, said out loud: each chip is one field, and it can be taken back. */
function chipsOf(
  value: EntrySearch,
  accounts: readonly Account[],
  payees: readonly Payee[],
  t: TFunction,
): Chip[] {
  const chips: Chip[] = []

  if (value.from !== undefined) {
    chips.push({ key: 'from', label: t('entry.filters.from', { date: value.from }) })
  }

  if (value.to !== undefined) {
    chips.push({ key: 'to', label: t('entry.filters.to', { date: value.to }) })
  }

  if (value.account !== undefined) {
    const refs = value.account.split(',')
    chips.push({
      key: 'account',
      label:
        refs.length === 1
          ? accountName(accounts.find((row) => row.ref === refs[0]))
          : countOf(t, refs.length, 'accounts'),
    })
  }

  if (value.category !== undefined) {
    const refs = value.category.split(',')
    chips.push({
      key: 'category',
      label:
        refs.length === 1
          ? accountName(accounts.find((row) => row.ref === refs[0]))
          : countOf(t, refs.length, 'categories'),
    })
  }

  if (value.payee !== undefined) {
    const refs = value.payee.split(',')
    const named = refs.map((ref) => payees.find((row) => row.ref === ref)?.name ?? '')

    chips.push({
      key: 'payee',
      label:
        named.length === 1
          ? (named[0] ?? t('entry.filters.unknownPayee'))
          : countOf(t, named.length, 'payees'),
    })
  }

  if (value.q !== undefined) {
    chips.push({ key: 'q', label: `"${value.q}"` })
  }

  if (value.refs !== undefined) {
    const refs = value.refs.split(',').filter((ref) => ref !== '')
    chips.push({
      key: 'refs',
      label:
        refs.length === 1
          ? t('entry.filters.ref', { ref: refs[0] ?? '' })
          : t('entry.filters.refs', { count: refs.length }),
    })
  }

  if (value.reversed !== undefined) {
    chips.push({
      key: 'reversed',
      label: t(
        value.reversed === 'true' ? 'entry.filters.reversedOnly' : 'entry.filters.reversedAndLive',
      ),
    })
  }

  if (value.reconciled !== undefined) {
    chips.push({
      key: 'reconciled',
      label: t(
        value.reconciled === 'true'
          ? 'entry.filters.reconciledOnly'
          : 'entry.filters.hideReconciled',
      ),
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
  const { t } = useTranslation()
  const chips = chipsOf(value, accounts, payees, t).filter((chip) => !hidden.includes(chip.key))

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
        {t('entry.filters.chip', { count: chips.length })}
      </Text>
      <button
        type="button"
        onClick={onClearAll}
        className="text-text-faint hover:text-danger ml-auto text-xs underline underline-offset-4"
      >
        {t('entry.filters.removeAll')}
      </button>
    </div>
  )
}
