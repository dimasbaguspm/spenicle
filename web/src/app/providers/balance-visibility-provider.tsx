import { storageKeys } from '@/shared/constant/storage'

import { useBroadcastStorage } from '@/shared/hooks/use-broadcast-storage'

import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'

type BalanceVisibilityState = {
  hidden: boolean
  toggle: () => void
}

const storageKey = storageKeys.balancesHidden

const BalanceVisibilityContext = createContext<BalanceVisibilityState | undefined>(undefined)

export function useBalanceVisibility(): BalanceVisibilityState {
  const value = useContext(BalanceVisibilityContext)

  if (value === undefined) {
    throw new Error('useBalanceVisibility is only available inside <BalanceVisibilityProvider>')
  }

  return value
}

/** Dashboard privacy is a per-browser glance preference: defaults to visible, never reaches the ledger. */
export function BalanceVisibilityProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useBroadcastStorage<boolean>(
    storageKey,
    (raw) => raw === 'yes',
    (value) => (value ? 'yes' : null),
  )

  const toggle = useCallback(() => {
    setHidden((current) => !current)
  }, [setHidden])

  const value = useMemo(() => ({ hidden, toggle }), [hidden, toggle])

  return (
    <BalanceVisibilityContext.Provider value={value}>{children}</BalanceVisibilityContext.Provider>
  )
}
