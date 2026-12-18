import { flushSync } from 'react-dom'

import { storageKeys } from '@/shared/constant/storage'
import { defaultPalette, isPaletteId, type PaletteId } from '@/shared/theme/palettes'
import { applyPaletteAssets } from '@/shared/theme/palette-assets'
import { postToServiceWorker } from '@/shared/lib/sw-bridge'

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
    applyPaletteAssets(palette)
    postToServiceWorker({ type: 'SET_PALETTE', palette })
  }, [palette])

  const setPalette = useCallback((next: PaletteId) => {
    const apply = () => {
      window.localStorage.setItem(paletteKey, next)
      setPaletteState(next)
      document.documentElement.dataset.palette = next
    }
    const doc = document as Document & { startViewTransition?: (update: () => void) => unknown }
    const moving =
      typeof doc.startViewTransition === 'function' &&
      typeof window.matchMedia === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (moving) {
      doc.startViewTransition?.(() => {
        flushSync(apply)
      })
      return
    }

    apply()
  }, [])

  const value = useMemo(() => ({ palette, setPalette }), [palette, setPalette])

  return <PaletteContext.Provider value={value}>{children}</PaletteContext.Provider>
}
