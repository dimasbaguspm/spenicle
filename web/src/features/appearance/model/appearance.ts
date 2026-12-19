import type { CSSProperties } from 'react'

import { colorPresets, iconByKey } from './catalog'

export type AppearanceValue = {
  /** a curated preset key */
  icon: string
  /** the content hash of an uploaded local icon, which wins over `icon` */
  iconHash: string
  /** `#RRGGBB`, or empty for the deterministic fallback */
  color: string
}

export type AppearanceEntity = 'account' | 'payee'

export type ResolvedAppearance = AppearanceValue & {
  /** unset means the tile shows the name's initial */
  icon: string
  iconHash: string
  color: string
}

export const emptyAppearance: AppearanceValue = { icon: '', iconHash: '', color: '' }

const hexPattern = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

export function normalizeHex(raw: string): string | undefined {
  const match = hexPattern.exec(raw.trim())
  if (match === null) {
    return undefined
  }

  const body = match[1]
  if (body === undefined) {
    return undefined
  }

  const expanded =
    body.length === 3
      ? body
          .split('')
          .map((char) => char + char)
          .join('')
      : body

  return `#${expanded.toUpperCase()}`
}

function documentOf(metadata: unknown): Record<string, unknown> | undefined {
  let value = metadata
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value) as unknown
    } catch {
      return undefined
    }
  }

  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

/** The web app's namespace: metadata is free-form, `appearance` is the block this client reads. */
export function parseAppearance(metadata: unknown): AppearanceValue {
  const document = documentOf(metadata)
  const raw = document?.appearance
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return emptyAppearance
  }

  const row = raw as Record<string, unknown>
  const iconHash =
    typeof row.icon_hash === 'string' && /^[0-9a-f]{64}$/.test(row.icon_hash) ? row.icon_hash : ''
  const icon = !iconHash && typeof row.icon === 'string' && iconByKey.has(row.icon) ? row.icon : ''
  const color = typeof row.color === 'string' ? (normalizeHex(row.color) ?? '') : ''

  return { icon, iconHash, color }
}

/** Whether somebody picked any part of this entity's look rather than leaving the fallback. */
export function isAppearanceConfigured(metadata: unknown): boolean {
  const value = parseAppearance(metadata)

  return value.icon !== '' || value.iconHash !== '' || value.color !== ''
}

/** Turn the picked appearance into the metadata object the API stores. */
export function appearanceMetadata(value: AppearanceValue): Record<string, unknown> {
  const appearance: Record<string, string> = {}
  if (value.iconHash !== '') {
    appearance.icon_hash = value.iconHash
  } else if (value.icon !== '') {
    appearance.icon = value.icon
  }

  const color = normalizeHex(value.color)
  if (color !== undefined) {
    appearance.color = color
  }

  return Object.keys(appearance).length === 0 ? {} : { appearance }
}

function hashOf(seed: string): number {
  let hash = 0

  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }

  return hash
}

export function fallbackIcon(kind: string | undefined, entity: AppearanceEntity): string {
  if (entity === 'payee') {
    return ''
  }

  switch (kind) {
    case 'asset':
      return 'wallet'
    case 'liability':
      return 'card'
    case 'equity':
      return 'equity'
    case 'income':
      return 'cash'
    default:
      return 'receipt'
  }
}

export function fallbackColor(seed: string): string {
  const preset = colorPresets[hashOf(seed) % colorPresets.length] ?? colorPresets[0]

  return preset?.hex ?? '#64625C'
}

/** A saved value with its default icon and color filled in, ready for a tile. */
export function resolveAppearance(
  metadata: unknown,
  options: { entity: AppearanceEntity; kind?: string | undefined; seed: string },
): ResolvedAppearance {
  const value = parseAppearance(metadata)

  return {
    icon:
      value.iconHash === ''
        ? value.icon === ''
          ? fallbackIcon(options.kind, options.entity)
          : value.icon
        : '',
    iconHash: value.iconHash,
    color: value.color === '' ? fallbackColor(options.seed) : value.color,
  }
}

export function colorStyle(color: string): CSSProperties {
  return {
    color: `color-mix(in srgb, ${color} 68%, var(--color-text))`,
    backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
    borderColor: `color-mix(in srgb, ${color} 34%, var(--color-border))`,
  }
}
