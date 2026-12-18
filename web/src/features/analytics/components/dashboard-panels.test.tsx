import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'

import { AssetsPanel } from './dashboard-panels'

const visibility = vi.hoisted(() => ({ hidden: false, toggle: vi.fn<() => void>() }))

vi.mock('@/app/providers', () => ({
  useBalanceVisibility: () => visibility,
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#accounts">{children}</a>,
}))

function renderPanel(figure = '257.500.000') {
  return render(
    <I18nextProvider i18n={i18n}>
      <AssetsPanel figure={figure} currency="IDR" />
    </I18nextProvider>,
  )
}

beforeEach(() => {
  visibility.hidden = false
  visibility.toggle.mockClear()
})

describe('AssetsPanel', () => {
  it('puts the dashboard eye toggle beside the amount and calls toggle', () => {
    renderPanel()

    expect(screen.getByText('257.500.000')).toBeInTheDocument()
    expect(screen.getByText('IDR')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: i18n.t('balance.hide') }))
    expect(visibility.toggle).toHaveBeenCalledTimes(1)
  })

  it('masks the figure and flips the button when hidden', () => {
    visibility.hidden = true
    renderPanel()

    expect(screen.queryByText('257.500.000')).not.toBeInTheDocument()
    expect(screen.getAllByText('••••••').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: i18n.t('balance.show') })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
