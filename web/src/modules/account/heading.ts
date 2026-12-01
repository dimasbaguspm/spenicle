import type { Account } from '@/api/types'
import { formatMoney } from '@/lib/money'

/** How far the booked balance and the ticked one have drifted, said in the header's own words. */
export function auditCaption(account: Account, units: number): string {
  const gap = BigInt(account.base_amount_minor) - BigInt(account.reconciled_minor)
  const figure = formatMoney((gap < 0n ? -gap : gap).toString(), units).toDisplay()
  const reconciled = formatMoney(account.reconciled_minor, units).toDisplay()
  const state = gap < 0n ? `${figure} ticked beyond the book` : `${figure} still to audit`

  return `${reconciled} reconciled, ${state}`
}
