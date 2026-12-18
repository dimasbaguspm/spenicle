import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { storageKeys } from '@/shared/constant/storage'
import { defaultFont, isFontId, type FontId } from '@/shared/theme/fonts'

type FontState = {
  font: FontId
  setFont: (next: FontId) => void
}

const fontKey = storageKeys.font

function storedFont(): FontId {
  const value = window.localStorage.getItem(fontKey)

  return isFontId(value) ? value : defaultFont
}

const FontContext = createContext<FontState | undefined>(undefined)

export function useFont(): FontState {
  const value = useContext(FontContext)

  if (value === undefined) {
    throw new Error('useFont is only available inside <FontProvider>')
  }

  return value
}

/** The typography pair is one device-local choice; `index.html` paints the same rule before paint. */
export function FontProvider({ children }: { children: ReactNode }) {
  const [font, setFontState] = useState<FontId>(storedFont)

  useEffect(() => {
    document.documentElement.dataset.font = font
  }, [font])

  const setFont = useCallback((next: FontId) => {
    window.localStorage.setItem(fontKey, next)
    setFontState(next)
    document.documentElement.dataset.font = next
  }, [])

  const value = useMemo(() => ({ font, setFont }), [font, setFont])

  return <FontContext.Provider value={value}>{children}</FontContext.Provider>
}
