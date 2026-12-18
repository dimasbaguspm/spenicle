import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'

import { Drawer } from '.'

describe('Drawer', () => {
  it.each(['bottom', 'right'] as const)(
    'shows a titled %s drawer with pinned footer and closes through Ark',
    async (side) => {
      const onOpenChange = vi.fn<(open: boolean) => void>()

      render(
        <I18nextProvider i18n={i18n}>
          <Drawer
            open
            onOpenChange={onOpenChange}
            label="Filters"
            description="Narrow the entries"
            side={side}
            footer={<button type="button">Apply</button>}
          >
            <input aria-label="Search" />
          </Drawer>
        </I18nextProvider>,
      )

      expect(screen.getByRole('dialog')).toHaveClass(`ui-drawer-panel-${side}`)
      expect(screen.getByText('Filters')).toBeInTheDocument()
      expect(screen.getByText('Narrow the entries')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Apply' })).toBeInTheDocument()
      expect(screen.getByRole('textbox', { name: 'Search' })).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: i18n.t('common.close') }))
      await waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledWith(false)
      })
    },
  )
})
