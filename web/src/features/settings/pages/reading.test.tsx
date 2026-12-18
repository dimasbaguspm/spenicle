import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'

import { ReadingPage } from './reading'

const state = vi.hoisted(() => ({
  config: { data: { enabled: false }, isPending: false, error: null as unknown },
  save: vi.fn<(body: unknown, options?: unknown) => void>(),
  clear: vi.fn<(body: unknown, options?: unknown) => void>(),
}))

vi.mock('../queries', () => ({
  useSnapToJSON: () => state.config,
  useSaveSnapToJSON: () => ({ mutate: state.save, isPending: false, error: null }),
  useClearSnapToJSON: () => ({ mutate: state.clear, isPending: false, error: null }),
}))

vi.mock('@/shared/ui/primitives/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

function renderPage() {
  return render(
    <I18nextProvider i18n={i18n}>
      <ReadingPage />
    </I18nextProvider>,
  )
}

beforeEach(() => {
  state.config = { data: { enabled: false }, isPending: false, error: null }
  state.save.mockClear()
  state.clear.mockClear()
})

describe('ReadingPage', () => {
  it('keeps Save off until a key is typed, then sends only the key', () => {
    renderPage()

    expect(screen.getByText(i18n.t('reading.statusOff'))).toBeInTheDocument()

    const save = screen.getByRole('button', { name: i18n.t('reading.save') })
    expect(save).toBeDisabled()

    fireEvent.change(screen.getByLabelText(i18n.t('reading.apiKey')), {
      target: { value: ' sjs_test_key ' },
    })

    expect(save).toBeEnabled()
    fireEvent.click(save)

    expect(state.save).toHaveBeenCalledWith({ api_key: 'sjs_test_key' }, expect.anything())
  })

  it('keeps Save off for a blank key and offers remove when on', async () => {
    state.config.data = { enabled: true }

    renderPage()

    expect(screen.getByText(i18n.t('reading.statusOn'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: i18n.t('reading.save') })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: i18n.t('reading.remove') }))
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('reading.removeConfirm') }))

    await waitFor(() => {
      expect(state.clear).toHaveBeenCalled()
    })
  })
})
