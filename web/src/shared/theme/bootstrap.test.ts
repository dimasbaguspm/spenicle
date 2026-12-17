import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1]

function runBootstrap(palette?: string): void {
  if (script === undefined) {
    throw new Error('index.html has no inline bootstrap script')
  }

  const storage = {
    getItem(key: string) {
      return key === 'spenicle.palette' ? (palette ?? null) : null
    },
  }

  delete document.documentElement.dataset.palette
  delete document.documentElement.dataset.theme

  const run = new Function('document', 'localStorage', script)
  run(document, storage)
}

afterEach(() => {
  delete document.documentElement.dataset.palette
  delete document.documentElement.dataset.theme
})

describe('palette bootstrap', () => {
  it('paints the stored palette before the first frame', () => {
    runBootstrap('dracula')

    expect(document.documentElement.dataset.palette).toBe('dracula')
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('falls back to Spenicle for a missing or unknown palette', () => {
    runBootstrap('missing')

    expect(document.documentElement.dataset.palette).toBe('spenicle')
  })
})
