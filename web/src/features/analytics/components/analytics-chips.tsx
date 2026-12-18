import type { TFunction } from 'i18next'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/shared/api/types'
import { Text } from '@/shared/ui/primitives/text'
import { accountName } from '@/shared/lib/account'

import type { AnalyticsSearch } from '../model/filters'
import { sourceLabelKeys } from '../model/labels'

type FilterKey = 'from' | 'to' | 'account' | 'category' | 'payee' | 'source'

type Chip = { key: FilterKey; label: string }

function valuesOf(raw: string | undefined): string[] {
  return (raw ?? '').split(',').filter((value) => value !== '')
}

function labelsFor(
  value: AnalyticsSearch,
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
    const refs = valuesOf(value.account)
    chips.push({
      key: 'account',
      label:
        refs.length === 1
          ? accountName(accounts.find((row) => row.ref === refs[0]))
          : t('entry.filters.accounts', { count: refs.length }),
    })
  }

  if (value.category !== undefined) {
    const refs = valuesOf(value.category)
    chips.push({
      key: 'category',
      label:
        refs.length === 1
          ? accountName(accounts.find((row) => row.ref === refs[0]))
          : t('entry.filters.categories', { count: refs.length }),
    })
  }

  if (value.payee !== undefined) {
    const refs = valuesOf(value.payee)
    const named = refs.map((ref) => payees.find((row) => row.ref === ref))
    chips.push({
      key: 'payee',
      label:
        refs.length === 1
          ? (named[0]?.name ?? t('entry.filters.unknownPayee'))
          : t('entry.filters.payees', { count: refs.length }),
    })
  }

  if (value.source !== undefined) {
    const sources = valuesOf(value.source)
    const first = sources[0]
    chips.push({
      key: 'source',
      label:
        sources.length === 1 && first !== undefined
          ? t(sourceLabelKeys[first as keyof typeof sourceLabelKeys] ?? 'analytics.filters.source')
          : t('analytics.filters.sources', { count: sources.length }),
    })
  }

  return chips
}

export function AnalyticsFilterChips({
  value,
  accounts,
  payees,
  onDismiss,
  onClearAll,
}: {
  value: AnalyticsSearch
  accounts: readonly Account[]
  payees: readonly Payee[]
  onDismiss: (key: FilterKey) => void
  onClearAll: () => void
}) {
  const { t } = useTranslation()
  const chips = labelsFor(value, accounts, payees, t)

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
