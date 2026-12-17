import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider, useTheme } from './theme-provider'

type ThemeApi = ReturnType<typeof useTheme>

function installMedia(initialLight: boolean) {
  let light = initialLight
  const listeners = new Set<() => void>()

  const mql = {
    get matches() {
      return light
    },
    media: '(prefers-color-scheme: light)',
    onchange: null,
    addEventListener: (_type: string, listener: () => void) => {
      listeners.add(listener)
    },
    removeEventListener: (_type: string, listener: () => void) => {
      listeners.delete(listener)
    },
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => true,
  } as unknown as MediaQueryList

  window.matchMedia = vi.fn<typeof window.matchMedia>(() => mql)

  return {
    emit(nextLight: boolean) {
      light = nextLight
      for (const listener of listeners) {
        listener()
      }
    },
  }
}

function renderTheme() {
  let api: ThemeApi | undefined

  function Probe() {
    api = useTheme()

    return null
  }

  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  )

  return () => {
    if (api === undefined) {
      throw new Error('ThemeProvider did not render')
    }

    return api
  }
}

let storage = new Map<string, string>()

beforeEach(() => {
  storage = new Map<string, string>()
  const fakeStorage = {
    get length() {
      return storage.size
    },
    clear() {
      storage.clear()
    },
    getItem(key: string) {
      return storage.get(key) ?? null
    },
    key(index: number) {
      return [...storage.keys()][index] ?? null
    },
    removeItem(key: string) {
      storage.delete(key)
    },
    setItem(key: string, value: string) {
      storage.set(key, value)
    },
  } satisfies Storage
  Object.defineProperty(window, 'localStorage', { configurable: true, value: fakeStorage })
  vi.stubGlobal('localStorage', fakeStorage)
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.palette
  document.documentElement.style.colorScheme = ''
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ThemeProvider', () => {
  it('follows the client mode and defaults to the Spenicle palette', () => {
    installMedia(true)
    const api = renderTheme()

    expect(api().mode).toBe('system')
    expect(api().resolvedMode).toBe('light')
    expect(api().palette).toBe('spenicle')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.dataset.palette).toBe('spenicle')
    expect(document.documentElement.style.colorScheme).toBe('light')
  })

  it('keeps mode and palette as independent persisted choices', () => {
    installMedia(false)
    const api = renderTheme()

    act(() => {
      api().setMode('light')
    })
    expect(window.localStorage.getItem('spenicle.theme')).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')

    act(() => {
      api().setPalette('dracula')
    })
    expect(window.localStorage.getItem('spenicle.palette')).toBe('dracula')
    expect(document.documentElement.dataset.palette).toBe('dracula')
    expect(api().mode).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('reads a stored palette and follows client mode changes only in system mode', () => {
    const media = installMedia(true)
    window.localStorage.setItem('spenicle.palette', 'preset-b')

    const api = renderTheme()
    expect(api().palette).toBe('preset-b')
    expect(document.documentElement.dataset.palette).toBe('preset-b')

    act(() => {
      media.emit(false)
    })
    expect(api().resolvedMode).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    act(() => {
      api().setMode('light')
    })
    act(() => {
      media.emit(false)
    })
    expect(api().resolvedMode).toBe('light')

    act(() => {
      api().setMode('system')
    })
    expect(window.localStorage.getItem('spenicle.theme')).toBeNull()
    expect(api().resolvedMode).toBe('dark')
  })

  it('falls back to the default palette when storage holds an unknown id', () => {
    installMedia(false)
    window.localStorage.setItem('spenicle.palette', 'missing-theme')

    const api = renderTheme()
    expect(api().palette).toBe('spenicle')
  })
})
