import type { Account, Entry, Payee } from '@/shared/api/types'
import { AppearanceTile } from '@/features/appearance'
import type { AccountIndex } from '@/shared/lib/account'

import { accountGlyph, entryGlyph, payeeGlyph, type PayeeIndex } from '../model/entry-appearance'

export function EntryGlyph({
  entry,
  accounts,
  payees,
  size = 'xs',
  className,
}: {
  entry: Entry
  accounts: AccountIndex
  payees?: PayeeIndex | undefined
  size?: 'xs' | 'sm' | 'md' | 'lg' | undefined
  className?: string | undefined
}) {
  const glyph = entryGlyph(entry, accounts, payees)

  return glyph === undefined ? null : (
    <AppearanceTile value={glyph.value} name={glyph.name} size={size} className={className} />
  )
}

export function AccountGlyph({
  account,
  size = 'xs',
  className,
}: {
  account: Account | undefined
  size?: 'xs' | 'sm' | 'md' | 'lg' | undefined
  className?: string | undefined
}) {
  if (account === undefined) {
    return null
  }

  const glyph = accountGlyph(account)

  return <AppearanceTile value={glyph.value} name={glyph.name} size={size} className={className} />
}

export function PayeeGlyph({
  payee,
  size = 'xs',
  className,
}: {
  payee: Payee | undefined
  size?: 'xs' | 'sm' | 'md' | 'lg' | undefined
  className?: string | undefined
}) {
  if (payee === undefined) {
    return null
  }

  const glyph = payeeGlyph(payee)

  return <AppearanceTile value={glyph.value} name={glyph.name} size={size} className={className} />
}
