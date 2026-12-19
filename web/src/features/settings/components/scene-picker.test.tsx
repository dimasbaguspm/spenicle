import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AtmosphereProvider, PaletteProvider } from '@/app/providers'
import { storageKeys } from '@/shared/constant/storage'
import { i18n } from '@/shared/i18n'

import { SceneControls } from './scene-controls'
import { ScenePicker } from './scene-picker'
import { SceneStylePicker } from './scene-style-picker'

function renderSettings() {
  return render(
    <I18nextProvider i18n={i18n}>
      <PaletteProvider>
        <AtmosphereProvider>
          <ScenePicker />
          <SceneStylePicker />
          <SceneControls />
        </AtmosphereProvider>
      </PaletteProvider>
    </I18nextProvider>,
  )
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
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('background scene controls', () => {
  it('filters scenes by group and shows the selected story', () => {
    renderSettings()

    const radios = screen.getAllByRole('radio', { name: /Embers/i })
    expect(radios).toHaveLength(1)
    expect(screen.getByText(/Slow glowing specks/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Sky' }))

    expect(screen.getByRole('radio', { name: /Orbit/i })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /Embers/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /Orbit/i }))

    expect(screen.getByText(/Small worlds circling/i)).toBeInTheDocument()
    expect(window.localStorage.getItem(storageKeys.atmosphere)).toContain('"scene":"orbit"')
  })

  it('lets a non-technical user pick a style and tune with reset controls', () => {
    renderSettings()

    const resetScene = screen.getByRole('button', { name: /Reset this scene/i })
    const resetAll = screen.getByRole('button', { name: /Reset everything/i })
    expect(resetScene).toBeDisabled()
    expect(resetAll).toBeDisabled()

    fireEvent.click(screen.getByRole('radio', { name: /Glassy/i }))
    expect(screen.getByRole('radio', { name: /Glassy/i })).toBeChecked()

    const density = screen.getByRole('slider', { name: 'Density' })
    const speed = screen.getByRole('slider', { name: 'Speed' })
    const visibility = screen.getByRole('slider', { name: 'Visibility' })

    fireEvent.change(density, { target: { value: '80' } })
    fireEvent.change(speed, { target: { value: '25' } })
    fireEvent.change(visibility, { target: { value: '70' } })

    expect(density).toHaveValue('80')
    expect(speed).toHaveValue('25')
    expect(visibility).toHaveValue('70')
    expect(screen.getByText('Saved automatically on this device.')).toBeInTheDocument()
    expect(resetScene).toBeEnabled()
    expect(resetAll).toBeEnabled()

    fireEvent.click(resetScene)

    expect(density).toHaveValue('45')
    expect(resetScene).toBeDisabled()

    fireEvent.click(resetAll)

    expect(window.localStorage.getItem(storageKeys.atmosphere)).toBeNull()
    expect(resetAll).toBeDisabled()
  })
})
