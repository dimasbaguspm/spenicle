import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const paletteIDs = [
  'spenicle',
  'dracula',
  'catppuccin',
  'gruvbox',
  'nord',
  'solarized',
  'rose-pine',
  'tokyo-night',
  'kanagawa',
  'everforest',
  'monokai',
  'ayu',
  'snowfall',
  'rainfall',
  'terracotta',
  'daybreak',
  'afterglow',
  'midnight',
  'moonlit',
  'meadow',
  'riviera',
  'cinder',
  'velvet',
  'harbor',
] as const
const requiredSemanticTokens = [
  'surface',
  'surface-raised',
  'surface-sunken',
  'border',
  'border-strong',
  'text',
  'text-muted',
  'text-faint',
  'primary',
  'primary-hover',
  'primary-soft',
  'on-primary',
  'accent',
  'accent-soft',
  'on-accent',
  'success',
  'warning',
  'info',
  'danger',
  'selection',
  'overlay',
  'shadow-sm',
  'shadow-md',
  'shadow-sheet',
  'shadow-rail',
  'shadow-panel',
  'shadow-hover',
  'shadow-press',
  'shadow-button',
  'picker-filter',
  'ornament-pattern',
  'ornament-pattern-size',
  'ornament-panel',
  'ornament-glow',
  'motion-fast',
  'motion-base',
  'motion-slow',
  'motion-ambient',
  'ease-standard',
  'ease-spring',
] as const

const requiredComponentTokens = [
  'ui-focus-ring',
  'ui-button-bg',
  'ui-button-bg-hover',
  'ui-button-fg',
  'ui-button-border',
  'ui-panel-bg',
  'ui-panel-border',
  'ui-panel-shadow',
  'ui-panel-hover-shadow',
  'ui-panel-ornament',
  'ui-button-shadow',
  'ui-button-press-shadow',
  'ui-control-bg',
  'ui-control-border',
  'ui-control-border-focus',
  'ui-select-surface',
  'ui-select-shadow',
  'ui-dialog-surface',
  'ui-dialog-backdrop',
  'ui-dialog-shadow',
  'ui-drawer-surface',
  'ui-drawer-backdrop',
  'ui-menu-surface',
  'ui-menu-shadow',
  'ui-fab-shadow',
  'feature-analytics-series-income',
  'feature-analytics-series-spend',
] as const

const contrastPairs: [string, string][] = [
  ['text', 'surface'],
  ['text', 'surface-raised'],
  ['text', 'surface-sunken'],
  ['text-muted', 'surface'],
  ['text-muted', 'surface-raised'],
  ['text-muted', 'surface-sunken'],
  ['text-faint', 'surface'],
  ['on-primary', 'primary'],
  ['on-accent', 'accent'],
  ['accent', 'surface'],
  ['success', 'surface'],
  ['warning', 'surface'],
  ['info', 'surface'],
  ['danger', 'surface'],
]

function readStylesFile(path: string): string {
  return readFileSync(join(process.cwd(), 'src/styles', path), 'utf8')
}

function paletteBlock(id: string): Record<string, string> {
  const css = readStylesFile(`./palettes/${id}.css`)
  const pattern = new RegExp(`\\[data-palette='${id}'\\][^{]*\\{([^}]*)\\}`, 'g')
  const match = pattern.exec(css)
  if (match === null) {
    throw new Error(`missing ${id} block`)
  }

  return Object.fromEntries(
    [...(match[1] ?? '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((entry) => [
      entry[1],
      (entry[2] ?? '').trim(),
    ]),
  )
}

function resolveValue(block: Record<string, string>, name: string, depth = 0): string {
  const raw = block[name]
  if (raw === undefined) {
    throw new Error(`missing token ${name}`)
  }

  if (depth > 8) {
    throw new Error(`token cycle at ${name}`)
  }

  const reference = /^var\((--[a-z0-9-]+)\)$/.exec(raw)
  if (reference === null) {
    return raw
  }

  return resolveValue(block, reference[1] ?? '', depth + 1)
}

function relativeLuminance(hex: string): number {
  const value = hex.replace('#', '')
  const channels =
    value.length === 3
      ? [...value].map((char) => Number.parseInt(`${char}${char}`, 16) / 255)
      : [0, 2, 4].map((index) => Number.parseInt(value.slice(index, index + 2), 16) / 255)

  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )

  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0)
}

function contrast(a: string, b: string): number {
  const first = relativeLuminance(a)
  const second = relativeLuminance(b)
  const lighter = Math.max(first, second)
  const darker = Math.min(first, second)

  return (lighter + 0.05) / (darker + 0.05)
}

describe('theme tokens', () => {
  it.each(paletteIDs)('%s defines six distinct, readable chart colours', (id) => {
    const block = paletteBlock(id)
    const surface = resolveValue(block, '--app-surface')
    const names = ['1', '2', '3', '4', '5', 'other']
    const colours = names.map((name) => resolveValue(block, `--ref-chart-${name}`))

    expect(new Set(colours).size).toBe(names.length)

    for (const colour of colours) {
      expect(contrast(colour, surface)).toBeGreaterThanOrEqual(3)
    }
  })

  it.each(paletteIDs)('%s defines every semantic token', (id) => {
    const block = paletteBlock(id)
    const missing = requiredSemanticTokens
      .map((token) => `--app-${token}`)
      .filter((token) => block[token] === undefined)

    expect(missing).toStrictEqual([])
  })

  it.each(paletteIDs)('%s passes the contrast contract', (id) => {
    const block = paletteBlock(id)

    for (const [foreground, background] of contrastPairs) {
      const foregroundValue = resolveValue(block, `--app-${foreground}`)
      const backgroundValue = resolveValue(block, `--app-${background}`)
      const ratio = contrast(foregroundValue, backgroundValue)

      expect(
        ratio,
        `${id} ${foreground}/${background} = ${ratio.toFixed(2)}`,
      ).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(paletteIDs)('%s has no light/dark mode selectors', (id) => {
    expect(readStylesFile(`./palettes/${id}.css`)).not.toContain('data-theme')
  })

  it('defines the shared component and feature token defaults', () => {
    const css = readStylesFile('./tokens.css')
    const missing = requiredComponentTokens
      .map((token) => `--${token}`)
      .filter((token) => !css.includes(token))

    expect(missing).toStrictEqual([])
  })

  it('keeps raw palette classes and hardcoded elevation out of shared components', () => {
    const root = join(process.cwd(), 'src')
    const dirs = ['shared/ui/primitives', 'app/layouts', 'features/analytics/components']
    const offenders: string[] = []

    const walk = (relative: string) => {
      for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
        const next = join(relative, entry.name)
        if (entry.isDirectory()) {
          walk(next)
          continue
        }
        if (!entry.name.endsWith('.tsx')) {
          continue
        }

        const source = readFileSync(join(root, next), 'utf8')
        if (
          /\b(?:bg|text|border|ring|ring-offset|fill|stroke)-(?:ink|porcelain|cherry|brass|jade|amber|lapis|oxblood)-/.test(
            source,
          ) ||
          /shadow-\[[^\]]*rgba\(/.test(source)
        ) {
          offenders.push(next)
        }
      }
    }

    for (const dir of dirs) {
      walk(dir)
    }

    expect(offenders).toStrictEqual([])
  })

  it('oversizes the panning atmosphere layer so no bare page edge is exposed', () => {
    const ornaments = readStylesFile('./ornaments.css')
    const motion = readStylesFile('./motion.css')
    const shell = /\.shell-atmosphere\s*\{([\s\S]*?)\n\}/.exec(ornaments)?.[1] ?? ''
    const layer = /\.shell-atmosphere::before\s*\{([\s\S]*?)\n\}/.exec(ornaments)?.[1] ?? ''
    const pan = /@keyframes ui-atmosphere-pan\s*\{([\s\S]*?)\n\}/.exec(motion)?.[1] ?? ''

    expect(shell).not.toContain('background-image')
    expect(shell).not.toContain('animation: ui-atmosphere-pan')
    expect(layer).toContain('background-image: var(--app-ornament-pattern)')
    expect(layer).toContain('inset: -22px 0 0 -28px')
    expect(layer).toContain('animation: ui-atmosphere-pan')
    expect(pan).toContain('translate3d(28px, 22px, 0)')
    expect(pan).not.toContain('background-position')
  })
})
