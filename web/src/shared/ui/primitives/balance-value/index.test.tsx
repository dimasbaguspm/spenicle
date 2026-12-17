import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'

import { i18n } from '@/shared/i18n'

import { BalanceValue } from './index'

describe('BalanceValue', () => {
  it('renders the figure when visible', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <BalanceValue value="1.250.000" hidden={false} />
      </I18nextProvider>,
    )

    expect(screen.getByText('1.250.000')).toBeInTheDocument()
  })

  it('does not render the amount when hidden', () => {
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <BalanceValue value="1.250.000" hidden />
      </I18nextProvider>,
    )

    expect(container.textContent).not.toContain('1.250.000')
    expect(container.textContent).toContain('••••••')
    expect(screen.getByText(i18n.t('balance.hidden'))).toBeInTheDocument()
  })
})
