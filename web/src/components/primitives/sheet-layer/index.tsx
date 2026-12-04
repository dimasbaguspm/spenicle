import { createContext, useContext, type ReactNode } from 'react'

/**
 * How deep inside bottom sheets this subtree sits. A picker asks that question because a sheet is
 * only a sheet when it is the top layer: inside a drawer the second sheet would be a second focus
 * trap, a second scroll lock and an escape key that closes the wrong thing. So the drawer publishes
 * its depth, and a picker below the surface keeps the anchored list.
 */
const SheetLayerContext = createContext(0)

export function SheetLayer({ children }: { children: ReactNode }) {
  const depth = useContext(SheetLayerContext)

  return <SheetLayerContext.Provider value={depth + 1}>{children}</SheetLayerContext.Provider>
}

export function useSheetDepth(): number {
  return useContext(SheetLayerContext)
}
