import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1]

function runBootstrap(input: { mode?: string; palette?: string; prefersLight?: boolean }): void {
  if (script === undefined) {
    throw new Error('index.html has no inline bootstrap script')
  }

  const values = new Map<string, string>()
  if (input.mode !== undefined) {
    values.set('spenicle.theme', input.mode)
  }
  if (input.palette !== undefined) {
    values.set('spenicle.palette', input.palette)
  }
  const storage = {
    getItem(key: string) {
      return values.get(key) ?? null
    },
  }

  window.matchMedia = (() =>
    ({
      matches: input.prefersLight === true,
    }) as MediaQueryList) as typeof window.matchMedia

  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.palette

  const run = new Function('window', 'document', 'localStorage', script)
  run(window, document, storage)
}

afterEach(() => {
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.palette
  document.documentElement.style.colorScheme = ''
})

describe('theme bootstrap', () => {
  it('paints stored mode and palette before the first frame', () => {
    runBootstrap({ mode: 'dark', palette: 'dracula', prefersLight: true })

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.dataset.palette).toBe('dracula')
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('follows the client mode and falls back to Spenicle for an unknown palette', () => {
    runBootstrap({ palette: 'missing', prefersLight: true })

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.dataset.palette).toBe('spenicle')
  })
})
