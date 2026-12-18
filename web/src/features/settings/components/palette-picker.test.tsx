import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'
import { palettes } from '@/shared/theme/palettes'

import { PalettePicker } from './palette-picker'

const state = vi.hoisted(() => ({
  palette: 'spenicle' as string,
  setPalette: vi.fn<(next: string) => void>(),
}))

vi.mock('@/app/providers', () => ({
  usePalette: () => ({ palette: state.palette, setPalette: state.setPalette }),
}))

vi.mock('@/shared/lib/installed', () => ({ isInstalledApp: () => false }))

describe('PalettePicker', () => {
  it('renders every palette as a compact radio card and selects another', () => {
    state.palette = 'spenicle'
    state.setPalette.mockClear()

    render(
      <I18nextProvider i18n={i18n}>
        <PalettePicker />
      </I18nextProvider>,
    )

    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(palettes.length)
    expect(screen.getByRole('radio', { name: /Spenicle/i })).toBeChecked()

    fireEvent.click(screen.getByRole('radio', { name: /Dracula/i }))

    expect(state.setPalette).toHaveBeenCalledWith('dracula')
  })
})
