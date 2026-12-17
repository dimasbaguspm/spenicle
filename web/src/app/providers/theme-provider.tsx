import { storageKeys } from '@/shared/constant/storage'
import { defaultPalette, isPaletteId, type PaletteId } from '@/shared/theme/palettes'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

export type Theme = 'light' | 'dark'

/** What the client asked for: a pinned mode, or the browser's own preference. */
export type ThemeChoice = Theme | 'system'

type ThemeState = {
  /** the mode preference: light, dark, or the client's own */
  mode: ThemeChoice
  /** the mode on screen now */
  resolvedMode: Theme
  palette: PaletteId
  setMode: (next: ThemeChoice) => void
  setPalette: (next: PaletteId) => void
  toggleMode: () => void
}

const themeKey = storageKeys.theme
const paletteKey = storageKeys.palette
const prefersLight = '(prefers-color-scheme: light)'

function storedMode(): ThemeChoice {
  const value = window.localStorage.getItem(themeKey)

  return value === 'light' || value === 'dark' ? value : 'system'
}

function storedPalette(): PaletteId {
  const value = window.localStorage.getItem(paletteKey)

  return isPaletteId(value) ? value : defaultPalette
}

const subscribeToSystem = (onChange: () => void) => {
  const media = window.matchMedia(prefersLight)
  media.addEventListener('change', onChange)

  return () => {
    media.removeEventListener('change', onChange)
  }
}

const systemTheme = (): Theme => (window.matchMedia(prefersLight).matches ? 'light' : 'dark')

const ThemeContext = createContext<ThemeState | undefined>(undefined)

export function useTheme(): ThemeState {
  const value = useContext(ThemeContext)

  if (value === undefined) {
    throw new Error('useTheme is only available inside <ThemeProvider>')
  }

  return value
}

/**
 * Mode and palette are independent, device-local choices. `index.html` paints the same
 * storage rule before the first frame, so nothing flashes the wrong mode or palette.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeChoice>(storedMode)
  const [palette, setPaletteState] = useState<PaletteId>(storedPalette)
  // the client's preference is read from the media query itself, so there is no state to sync
  const system = useSyncExternalStore(subscribeToSystem, systemTheme, () => 'dark' as Theme)
  const resolvedMode: Theme = mode === 'system' ? system : mode

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedMode
    document.documentElement.dataset.palette = palette
    document.documentElement.style.colorScheme = resolvedMode
  }, [resolvedMode, palette])

  const setMode = useCallback((next: ThemeChoice) => {
    setModeState(next)

    if (next === 'system') {
      window.localStorage.removeItem(themeKey)
      return
    }

    window.localStorage.setItem(themeKey, next)
  }, [])

  const setPalette = useCallback((next: PaletteId) => {
    setPaletteState(next)
    window.localStorage.setItem(paletteKey, next)
  }, [])

  const toggleMode = useCallback(() => {
    setMode(resolvedMode === 'dark' ? 'light' : 'dark')
  }, [setMode, resolvedMode])

  const value = useMemo(
    () => ({ mode, resolvedMode, palette, setMode, setPalette, toggleMode }),
    [mode, resolvedMode, palette, setMode, setPalette, toggleMode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
