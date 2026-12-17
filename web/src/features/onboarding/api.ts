import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { LedgerSetup, Settings } from '../../shared/api/types'

/**
 * The claim write. A fresh instance is open, so there is no credential to send: the
 * body carries the password the instance is being closed with, in the same transaction
 * that locks the base currency and posts the opening balances.
 */
export async function openLedger(body: LedgerSetup): Promise<Settings> {
  return unwrap<Settings>(api.POST('/api/setup', { body }))
}
