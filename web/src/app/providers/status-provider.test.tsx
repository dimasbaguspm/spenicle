import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'
import { reportStatus } from '@/shared/lib/status'

import { StatusProvider } from './status-provider'

describe('StatusProvider', () => {
  it('offers the way back a write handed over, and takes it once', async () => {
    const undo = vi.fn<() => void>()

    render(
      <I18nextProvider i18n={i18n}>
        <StatusProvider>
          <div>a screen</div>
        </StatusProvider>
      </I18nextProvider>,
    )

    act(() => {
      reportStatus({
        tone: 'done',
        message: i18n.t('entry.posted'),
        action: { label: i18n.t('common.undo'), onSelect: undo },
      })
    })

    fireEvent.click(await screen.findByRole('button', { name: i18n.t('common.undo') }))

    expect(undo).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: i18n.t('common.undo') })).toBeNull()
    })
  })
})
