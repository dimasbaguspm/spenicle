import { storageKeys } from '@/shared/constant/storage'
import { useBroadcastStorage } from '@/shared/hooks/use-broadcast-storage'

import { defaultLedgerView, isLedgerView, type LedgerView } from './model/view'

export function useLedgerView() {
  const [view, setView] = useBroadcastStorage<LedgerView>(
    storageKeys.ledgerView,
    (raw) => (isLedgerView(raw) ? raw : defaultLedgerView),
    (value) => value,
  )

  return { view, setView }
}
