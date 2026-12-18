import type { TFunction } from 'i18next'
import { CreditCard, Scale, Tag, TrendingUp, Wallet, type LucideIcon } from 'lucide-react'

import type { Account } from '@/shared/api/types'
import { absent } from '@/shared/lib/text'

/** The catalog keys a grouped balance list draws its headings from. */
export type AccountGroupKey =
  | 'account.kinds.asset'
  | 'account.kinds.liability'
  | 'account.kinds.equity'
  | 'account.kinds.expense'
  | 'account.kinds.income'

/** One heading in a grouped balance list: the kind, and the catalog key that names it. */
export type AccountGroup = { readonly kind: string; readonly key: AccountGroupKey }

/** The kinds that hold money, in the order a balance sheet reads them. */
export const moneyGroups: readonly AccountGroup[] = [
  { kind: 'asset', key: 'account.kinds.asset' },
  { kind: 'liability', key: 'account.kinds.liability' },
  { kind: 'equity', key: 'account.kinds.equity' },
]

/** The kinds that name what money was for. A category is an account with no money in it. */
export const categoryGroups: readonly AccountGroup[] = [
  { kind: 'expense', key: 'account.kinds.expense' },
  { kind: 'income', key: 'account.kinds.income' },
]

/** The glyph a kind wears: a wallet holds money, a card owes it, a tag is what it was for. */
export function kindIcon(kind: string | undefined): LucideIcon {
  switch (kind) {
    case 'liability':
      return CreditCard
    case 'expense':
      return Tag
    case 'income':
      return TrendingUp
    case 'equity':
      return Scale
    default:
      return Wallet
  }
}

/**
 * The two directions a payment runs, as a form asks for one: a category decides which. The keys, not
 * the words — a pure module has no reader to write for.
 */
export const directions = [
  { key: 'entry.composeForm.typeExpense', value: 'expense' },
  { key: 'entry.composeForm.typeIncome', value: 'income' },
] as const

/** Both screens together: what a picker or a roll-up still needs. */
export const accountGroups: readonly AccountGroup[] = [...moneyGroups, ...categoryGroups]

/** A posting is money only on an asset or a liability; every other side is the category. */
export function isMoneyKind(kind: string | undefined): boolean {
  return kind === 'asset' || kind === 'liability'
}

export function isCategoryKind(kind: string | undefined): boolean {
  return kind === 'expense' || kind === 'income'
}

/** Which screen an account belongs to; equity is money, because it is a side of the balance sheet. */
export type AccountScope = 'money' | 'category'

export function accountScope(kind: string | undefined): AccountScope {
  return isCategoryKind(kind) ? 'category' : 'money'
}

type KindKey =
  | 'account.kind.asset'
  | 'account.kind.liability'
  | 'account.kind.equity'
  | 'account.kind.expense'
  | 'account.kind.income'
  | 'account.kind.expenseCategory'
  | 'account.kind.incomeCategory'

/** What a create form offers: only the kinds of the scope the screen belongs to. */
export function kindOptions(scope: AccountScope): { key: KindKey; value: string }[] {
  return scope === 'category'
    ? [
        { key: 'account.kind.expenseCategory', value: 'expense' },
        { key: 'account.kind.incomeCategory', value: 'income' },
      ]
    : [
        { key: 'account.kind.asset', value: 'asset' },
        { key: 'account.kind.liability', value: 'liability' },
        { key: 'account.kind.equity', value: 'equity' },
      ]
}

const kindKeys: Record<string, KindKey> = {
  asset: 'account.kind.asset',
  liability: 'account.kind.liability',
  equity: 'account.kind.equity',
  expense: 'account.kind.expense',
  income: 'account.kind.income',
}

export function accountKindLabel(kind: string | undefined, t: TFunction): string {
  const key = kindKeys[kind ?? '']

  return key === undefined ? absent : t(key)
}

/** The first kind of a scope, so a form opens on something valid instead of an empty picker. */
export function defaultKind(scope: AccountScope): string {
  return scope === 'category' ? 'expense' : 'asset'
}
/** ref → row, so a register line can read a posting's account without a second fetch. */
export type AccountIndex = Map<string, Account>

export function accountIndex(accounts: readonly Account[]): AccountIndex {
  return new Map(accounts.map((account) => [account.ref, account]))
}

export function accountName(account: Account | undefined): string {
  return account?.name === undefined || account.name === '' ? absent : account.name
}
