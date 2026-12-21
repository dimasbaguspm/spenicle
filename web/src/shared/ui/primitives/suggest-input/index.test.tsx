import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { SuggestInput, type SuggestInputLabels, type SuggestOption } from '.'

const options: SuggestOption[] = [
  { value: 'flat white', label: 'flat white', detail: 'used 3 times' },
  { value: 'kopi susu', label: 'kopi susu', detail: 'used once' },
]

const labels: SuggestInputLabels = {
  trigger: 'Show earlier notes',
  empty: 'No earlier note matches yet.',
  loading: 'Loading',
  results: (count) => `${String(count)} earlier notes`,
}

function Harness({ initial = '', items = options }: { initial?: string; items?: SuggestOption[] }) {
  const [value, setValue] = useState(initial)

  return <SuggestInput value={value} options={items} labels={labels} onChange={setValue} />
}

describe('SuggestInput', () => {
  it('keeps whatever is typed as the value', () => {
    render(<Harness />)

    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'a brand new note' } })

    expect(input).toHaveValue('a brand new note')
  })

  it('opens from the history trigger and fills the input from a chosen option', async () => {
    render(<Harness />)

    fireEvent.click(screen.getByRole('button', { name: labels.trigger }))
    const option = await screen.findByRole('option', { name: /kopi susu/ })
    fireEvent.click(option)

    await waitFor(() => {
      expect(screen.getByRole('combobox')).toHaveValue('kopi susu')
      expect(screen.queryByRole('option')).not.toBeInTheDocument()
    })
  })

  it('picks a highlighted option with Enter without submitting the form', async () => {
    const onSubmit = vi.fn<() => void>()
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <Harness />
      </form>,
    )

    const input = screen.getByRole('combobox')
    fireEvent.click(screen.getByRole('button', { name: labels.trigger }))
    await screen.findByRole('option', { name: /flat white/ })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    await waitFor(() => {
      expect(document.querySelector('[data-highlighted]')).not.toBeNull()
    })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => {
      expect(input).toHaveValue('flat white')
    })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('shows the empty sentence when nothing matches', async () => {
    render(<Harness items={[]} />)

    fireEvent.click(screen.getByRole('button', { name: labels.trigger }))

    expect(await screen.findByText(labels.empty)).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })
})
