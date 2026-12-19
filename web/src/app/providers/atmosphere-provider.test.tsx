import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { storageKeys } from '@/shared/constant/storage'
import { defaultProfile } from '@/shared/theme/atmosphere'

import { AtmosphereProvider, useAtmosphere } from './atmosphere-provider'
import { PaletteProvider, usePalette } from './palette-provider'

type AtmosphereApi = ReturnType<typeof useAtmosphere>
type PaletteApi = ReturnType<typeof usePalette>

function renderAtmosphere() {
  let atmosphere: AtmosphereApi | undefined
  let palette: PaletteApi | undefined

  function Probe() {
    atmosphere = useAtmosphere()
    palette = usePalette()

    return null
  }

  render(
    <PaletteProvider>
      <AtmosphereProvider>
        <Probe />
      </AtmosphereProvider>
    </PaletteProvider>,
  )

  return {
    atmosphere: () => atmosphere as AtmosphereApi,
    palette: () => palette as PaletteApi,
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
  delete document.documentElement.dataset.palette
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('AtmosphereProvider', () => {
  it('starts on the palette suggested scene with its defaults and stores nothing', () => {
    const api = renderAtmosphere()

    expect(api.atmosphere().scene).toBe('embers')
    expect(api.atmosphere().profile).toStrictEqual(defaultProfile('embers'))
    expect(api.atmosphere().isDefault).toBe(true)
    expect(api.atmosphere().hasStored).toBe(false)
    expect(window.localStorage.getItem(storageKeys.atmosphere)).toBeNull()
  })

  it('lets the scene follow the palette until the user chooses one', () => {
    const api = renderAtmosphere()

    act(() => {
      api.palette().setPalette('meadow')
    })
    expect(api.atmosphere().scene).toBe('leaves')

    act(() => {
      api.atmosphere().setScene('orbit')
    })
    act(() => {
      api.palette().setPalette('riviera')
    })

    expect(api.atmosphere().scene).toBe('orbit')
    expect(window.localStorage.getItem(storageKeys.atmosphere)).toContain('"scene":"orbit"')
  })

  it('saves style and clamped controls per scene and resets them', () => {
    const api = renderAtmosphere()

    act(() => {
      api.atmosphere().setScene('snow')
    })
    act(() => {
      api.atmosphere().setStyle('glassy')
      api.atmosphere().setControl('density', 150)
      api.atmosphere().setControl('velocity', -10)
      api.atmosphere().setControl('opacity', 40)
    })

    expect(api.atmosphere().profile).toStrictEqual({
      style: 'glassy',
      density: 100,
      velocity: 0,
      opacity: 40,
    })
    expect(api.atmosphere().isDefault).toBe(false)
    expect(api.atmosphere().hasStored).toBe(true)

    act(() => {
      api.atmosphere().resetScene()
    })

    expect(api.atmosphere().profile).toStrictEqual(defaultProfile('snow'))
    expect(api.atmosphere().isDefault).toBe(true)
    expect(api.atmosphere().scene).toBe('snow')

    act(() => {
      api.atmosphere().resetAll()
    })

    expect(api.atmosphere().hasStored).toBe(false)
    expect(api.atmosphere().scene).toBe('embers')
    expect(window.localStorage.getItem(storageKeys.atmosphere)).toBeNull()
  })

  it('keeps one scene profile independent from another', () => {
    const api = renderAtmosphere()

    act(() => {
      api.atmosphere().setScene('orbit')
    })
    act(() => {
      api.atmosphere().setControl('opacity', 20)
    })
    act(() => {
      api.atmosphere().setScene('lava')
    })

    expect(api.atmosphere().profile.opacity).toBe(defaultProfile('lava').opacity)

    act(() => {
      api.atmosphere().setScene('orbit')
    })

    expect(api.atmosphere().profile.opacity).toBe(20)
  })
})
