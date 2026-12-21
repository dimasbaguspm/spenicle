import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'

import { Breadcrumb } from './index'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))

type Crumb = {
  label: string
  to?: string | undefined
}

const cases: {
  name: string
  items: readonly Crumb[]
  links: readonly string[]
  current?: string | undefined
}[] = [
  {
    name: 'a single crumb is the current page',
    items: [{ label: 'Entries' }],
    links: [],
    current: 'Entries',
  },
  {
    name: 'a list page leaves its own crumb as the non-clickable current page',
    items: [
      { label: 'Home', to: '/dashboard' },
      { label: 'Manage', to: '/manage' },
      { label: 'Accounts' },
    ],
    links: ['Home', 'Manage'],
    current: 'Accounts',
  },
  {
    name: 'a detail page keeps its final list crumb as a link back',
    items: [
      { label: 'Manage', to: '/manage' },
      { label: 'Accounts', to: '/manage/accounts' },
    ],
    links: ['Manage', 'Accounts'],
  },
  {
    name: 'a new page marks its own crumb current after the linked list',
    items: [
      { label: 'Manage', to: '/manage' },
      { label: 'Accounts', to: '/manage/accounts' },
      { label: 'New' },
    ],
    links: ['Manage', 'Accounts'],
    current: 'New',
  },
]

function renderCrumb(items: readonly Crumb[]) {
  return render(
    <I18nextProvider i18n={i18n}>
      <Breadcrumb items={items} />
    </I18nextProvider>,
  )
}

describe('Breadcrumb', () => {
  it.each(cases)('$name', (tc) => {
    const { container } = renderCrumb(tc.items)

    const links = screen.queryAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([...tc.links])

    const current = [...container.querySelectorAll('[aria-current="page"]')]
    expect(current.map((node) => node.textContent)).toEqual(
      tc.current === undefined ? [] : [tc.current],
    )
  })

  it('folds a five-stop trail to its first and last two stops', () => {
    const { container } = renderCrumb([
      { label: 'Home', to: '/dashboard' },
      { label: 'Manage', to: '/manage' },
      { label: 'Payees', to: '/manage/payees' },
      { label: 'Grab', to: '/manage/payees/abc' },
      { label: 'Edit' },
    ])

    const stops = [...container.querySelectorAll('ol > li')]
      .filter((node) => node.getAttribute('aria-hidden') !== 'true')
      .map((node) => {
        const visible = node.cloneNode(true) as HTMLElement
        visible.querySelector('.sr-only')?.remove()

        return visible.textContent?.replace(/\s+/g, ' ').trim()
      })

    expect(stops).toEqual(['Home', '…', 'Grab', 'Edit'])
    expect(container.querySelector('.sr-only')?.textContent).toBe('Manage, Payees')
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Home', 'Grab'])
  })

  it('leaves a four-stop trail unfolded', () => {
    const { container } = renderCrumb([
      { label: 'Home', to: '/dashboard' },
      { label: 'Manage', to: '/manage' },
      { label: 'Payees', to: '/manage/payees' },
      { label: 'Grab' },
    ])

    const stops = [...container.querySelectorAll('ol > li')]
      .filter((node) => node.getAttribute('aria-hidden') !== 'true')
      .map((node) => node.textContent?.replace(/\s+/g, ' ').trim())

    expect(stops).toEqual(['Home', 'Manage', 'Payees', 'Grab'])
    expect(container.querySelector('.sr-only')).toBeNull()
  })
})
