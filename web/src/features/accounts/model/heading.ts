import type { TFunction } from 'i18next'

import type { Account } from '@/shared/api/types'
import { maskBalance } from '@/shared/lib/balance'
import { formatMoney } from '@/shared/lib/money'

/** How far the booked balance and the ticked one have drifted, said in the header's own words. */
export function auditCaption(
  account: Account,
  units: number,
  t: TFunction,
  hidden = false,
): string {
  const gap = BigInt(account.base_amount_minor) - BigInt(account.reconciled_minor)
  const figure = maskBalance(
    formatMoney((gap < 0n ? -gap : gap).toString(), units).toDisplay(),
    hidden,
  )
  const reconciled = maskBalance(formatMoney(account.reconciled_minor, units).toDisplay(), hidden)

  return gap < 0n
    ? t('account.audit.beyond', { reconciled, figure })
    : t('account.audit.toAudit', { reconciled, figure })
}
