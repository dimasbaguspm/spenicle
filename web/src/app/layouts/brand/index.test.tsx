import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Brand } from './index'

describe('Brand', () => {
  it('renders the palette-token mark and no visible wordmark', () => {
    const { container } = render(<Brand />)
    const svg = container.querySelector('svg')

    expect(container.textContent).toBe('')
    expect(svg?.getAttribute('aria-label')).toBe('Spenicle')
    expect(svg?.querySelectorAll('path')).toHaveLength(3)
    expect(svg?.querySelector('circle')).toHaveClass('fill-accent')
    expect(container.innerHTML).toContain('stroke-primary')
    expect(container.innerHTML).toContain('stroke-accent')
    expect(container.innerHTML).toContain('stroke-text')
    expect(container.innerHTML).toContain('rotate(180 512 512)')
  })
})
