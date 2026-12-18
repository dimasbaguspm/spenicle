import { useCallback, useState } from 'react'

import { readLedgerView, writeLedgerView, type LedgerView } from './model/view'

export function useLedgerView() {
  const [view, setViewState] = useState<LedgerView>(readLedgerView)
  const setView = useCallback((next: LedgerView) => {
    writeLedgerView(next)
    setViewState(next)
  }, [])

  return { view, setView }
}
