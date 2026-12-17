import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'

import { CrashGuard } from './crash-guard'

function Boom(): never {
  throw new Error('a row could not be drawn')
}

describe('CrashGuard', () => {
  it('names the crash instead of leaving an empty page', () => {
    // React reports the caught error itself; the wall is what is under test here
    const reported = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <I18nextProvider i18n={i18n}>
        <CrashGuard>
          <Boom />
        </CrashGuard>
      </I18nextProvider>,
    )

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(i18n.t('crash.title'))
    expect(screen.getByText(/a row could not be drawn/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: i18n.t('common.reload') })).toBeInTheDocument()

    reported.mockRestore()
  })
})
