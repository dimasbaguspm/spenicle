import { storageKeys } from '@/shared/constant/storage'

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

type BalanceVisibilityState = {
  hidden: boolean
  toggle: () => void
}

const storageKey = storageKeys.balancesHidden

function storedHidden(): boolean {
  return window.localStorage.getItem(storageKey) === 'yes'
}

const BalanceVisibilityContext = createContext<BalanceVisibilityState | undefined>(undefined)

export function useBalanceVisibility(): BalanceVisibilityState {
  const value = useContext(BalanceVisibilityContext)

  if (value === undefined) {
    throw new Error('useBalanceVisibility is only available inside <BalanceVisibilityProvider>')
  }

  return value
}

/** Balance visibility is a per-browser glance preference: defaults to visible, never reaches the ledger. */
export function BalanceVisibilityProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(storedHidden)

  const toggle = useCallback(() => {
    setHidden((current) => {
      const next = !current

      if (next) {
        window.localStorage.setItem(storageKey, 'yes')
      } else {
        window.localStorage.removeItem(storageKey)
      }

      return next
    })
  }, [])

  const value = useMemo(() => ({ hidden, toggle }), [hidden, toggle])

  return (
    <BalanceVisibilityContext.Provider value={value}>{children}</BalanceVisibilityContext.Provider>
  )
}
