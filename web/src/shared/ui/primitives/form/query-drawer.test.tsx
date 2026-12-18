import { act, fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'

import { QueryDrawer } from './query-drawer'
import { TextField } from './text-field'

type Values = { q: string }

describe('QueryDrawer', () => {
  it('renders fields in the body and Clear / Apply in the pinned footer', async () => {
    const onApply = vi.fn<(values: Values) => void>()
    const onClear = vi.fn<() => void>()

    await act(async () => {
      render(
        <I18nextProvider i18n={i18n}>
          <QueryDrawer
            open
            onOpenChange={vi.fn<(open: boolean) => void>()}
            label={i18n.t('entry.filters.title')}
            values={{ q: '' }}
            onApply={onApply}
            onClear={onClear}
          >
            <TextField<Values> name="q" label="Search" />
          </QueryDrawer>
        </I18nextProvider>,
      )
      await Promise.resolve()
    })

    const apply = screen.getByRole('button', { name: i18n.t('common.apply') })
    const field = screen.getByRole('textbox', { name: 'Search' })

    expect(field).toBeInTheDocument()
    expect(apply).toHaveAttribute('form')
    expect(apply).toHaveAttribute('type', 'submit')

    fireEvent.change(field, { target: { value: 'coffee' } })
    fireEvent.click(apply)
    expect(onApply).toHaveBeenCalledWith({ q: 'coffee' })

    fireEvent.click(screen.getByRole('button', { name: i18n.t('common.clear') }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('disables Clear when there is nothing to clear', async () => {
    await act(async () => {
      render(
        <I18nextProvider i18n={i18n}>
          <QueryDrawer
            open
            onOpenChange={vi.fn<(open: boolean) => void>()}
            label="Filters"
            values={{ q: '' }}
            onApply={vi.fn<(values: Values) => void>()}
            onClear={vi.fn<() => void>()}
            clearDisabled
          >
            <TextField<Values> name="q" label="Search" />
          </QueryDrawer>
        </I18nextProvider>,
      )
      await Promise.resolve()
    })

    expect(screen.getByRole('button', { name: i18n.t('common.clear') })).toBeDisabled()
  })
})
