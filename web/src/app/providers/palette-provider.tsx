import { storageKeys } from '@/shared/constant/storage'
import { defaultPalette, isPaletteId, type PaletteId } from '@/shared/theme/palettes'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

type PaletteState = {
  palette: PaletteId
  setPalette: (next: PaletteId) => void
}

const paletteKey = storageKeys.palette

function storedPalette(): PaletteId {
  const value = window.localStorage.getItem(paletteKey)

  return isPaletteId(value) ? value : defaultPalette
}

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
  const [palette, setPaletteState] = useState<PaletteId>(storedPalette)

  useEffect(() => {
    document.documentElement.dataset.palette = palette
  }, [palette])

  const setPalette = useCallback((next: PaletteId) => {
    setPaletteState(next)
    window.localStorage.setItem(paletteKey, next)
  }, [])

  const value = useMemo(() => ({ palette, setPalette }), [palette, setPalette])

  return <PaletteContext.Provider value={value}>{children}</PaletteContext.Provider>
}
