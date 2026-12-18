import { storageKeys } from '@/shared/constant/storage'
import { defaultPalette, isPaletteId, type PaletteId } from '@/shared/theme/palettes'
import { applyPaletteAssets } from '@/shared/theme/palette-assets'
import { postToServiceWorker } from '@/shared/lib/sw-bridge'
import { useBroadcastStorage } from '@/shared/hooks/use-broadcast-storage'

import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'

type PaletteState = {
  palette: PaletteId
  setPalette: (next: PaletteId) => void
}

const paletteKey = storageKeys.palette

const PaletteContext = createContext<PaletteState | undefined>(undefined)

export function usePalette(): PaletteState {
  const value = useContext(PaletteContext)

  if (value === undefined) {
    throw new Error('usePalette is only available inside <PaletteProvider>')
  }

  return value
}

/** The palette is one device-local choice; `index.html` paints the same rule before first paint. */
export function PaletteProvider({ children }: { children: ReactNode }) {
  const [palette, setPaletteState] = useBroadcastStorage<PaletteId>(
    paletteKey,
    (raw) => (isPaletteId(raw) ? raw : defaultPalette),
    (value) => value,
  )

  useEffect(() => {
    document.documentElement.dataset.palette = palette
    applyPaletteAssets(palette)
    postToServiceWorker({ type: 'SET_PALETTE', palette })
  }, [palette])

  const setPalette = useCallback(
    (next: PaletteId) => {
      setPaletteState(next)
      document.documentElement.dataset.palette = next
    },
    [setPaletteState],
  )

  const value = useMemo(() => ({ palette, setPalette }), [palette, setPalette])

  return <PaletteContext.Provider value={value}>{children}</PaletteContext.Provider>
}
