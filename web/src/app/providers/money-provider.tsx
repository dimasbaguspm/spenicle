import { createContext, useContext, type ReactNode } from 'react'

import { useMoney } from '@/shared/hooks/use-money'
import type { MoneyScale } from '@/shared/lib/money'

const MoneyContext = createContext<MoneyScale | undefined>(undefined)

/**
 * The base currency, stated once. A field inside the signed-in shell hands its amount over at the
 * one scale the ledger keeps, so no route threads `units` through three components and no screen
 * can group a figure at a currency the instance does not use.
 */
export function MoneyProvider({ children }: { children: ReactNode }) {
  const { scale } = useMoney()

  return <MoneyContext.Provider value={scale}>{children}</MoneyContext.Provider>
}

export function useMoneyScale(): MoneyScale {
  const scale = useContext(MoneyContext)

  if (scale === undefined) {
    throw new Error('useMoneyScale is only available inside <MoneyProvider>')
  }

  return scale
}
