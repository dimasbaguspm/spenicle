import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'
import { fonts } from '@/shared/theme/fonts'

import { FontPicker } from './font-picker'

const state = vi.hoisted(() => ({
  font: 'spenicle' as string,
  setFont: vi.fn<(next: string) => void>(),
}))

vi.mock('@/app/providers', () => ({
  useFont: () => ({ font: state.font, setFont: state.setFont }),
}))

describe('FontPicker', () => {
  it('renders every typography pair as a radio card and selects another', () => {
    state.font = 'spenicle'
    state.setFont.mockClear()

    render(
      <I18nextProvider i18n={i18n}>
        <FontPicker />
      </I18nextProvider>,
    )

    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(fonts.length)
    expect(screen.getByRole('radio', { name: /Spenicle/i })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Spenicle/i }).closest('label')?.dataset.font).toBe(
      'spenicle',
    )

    fireEvent.click(screen.getByRole('radio', { name: /Journal/i }))

    expect(state.setFont).toHaveBeenCalledWith('journal')
  })
})
