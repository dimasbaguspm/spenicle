export const PALETTE_IDS = [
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
]

export const FONT_IDS = [
  'spenicle',
  'jakarta',
  'jakarta-editorial',
  'ledger',
  'journal',
  'studio',
  'clear',
  'system',
]

export const SCENE_IDS = [
  'embers',
  'sparks',
  'bokeh',
  'grain',
  'aurora',
  'rain',
  'petals',
  'neon-rain',
  'waves',
  'fireflies',
  'prism',
  'mist',
  'snow',
  'downpour',
  'dunes',
  'daybreak',
  'afterglow',
  'stars',
  'moon',
  'orbit',
  'sun',
  'flare',
  'aura',
  'lava',
  'tree',
  'branch',
  'leaves',
  'droplets',
  'ice',
]

export const SCENE_STYLE_IDS = ['minimal', 'glassy', 'organic', 'graphic']

export const DEFAULT_LOOK = {
  palette: 'spenicle',
  font: 'jakarta',
  scene: 'embers',
  scenePicked: false,
  style: 'organic',
  density: 45,
  velocity: 45,
  opacity: 55,
}

const paletteIds = new Set(PALETTE_IDS)
const fontIds = new Set(FONT_IDS)
const sceneIds = new Set(SCENE_IDS)
const styleIds = new Set(SCENE_STYLE_IDS)

const clamp = (value, min, max) => Math.min(max, Math.max(min, Math.round(value)))

const numberOr = (value, fallback) => {
  const number = Number(value)
  return Number.isFinite(number) ? clamp(number, 0, 100) : fallback
}

export function normalizeBase(value) {
  return String(value ?? '').trim().replace(/\/+$/, '')
}

export function validateBase(value) {
  const trimmed = String(value ?? '').trim()
  if (trimmed === '') {
    return null
  }
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null
    }
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`
  } catch {
    return null
  }
}

export function parseLook(queryString, stored) {
  const fallback = { ...DEFAULT_LOOK }
  const query = new URLSearchParams(queryString ?? '')
  let saved = {}

  if (typeof stored === 'string') {
    try {
      const parsed = JSON.parse(stored)
      if (parsed && typeof parsed === 'object') {
        saved = parsed
      }
    } catch {
      saved = {}
    }
  } else if (stored && typeof stored === 'object') {
    saved = stored
  }

  const pick = (key) => {
    const queryValue = query.get(key)
    return queryValue !== null ? queryValue : saved[key]
  }

  const look = { ...fallback, scenePicked: Boolean(saved.scenePicked) }
  const palette = pick('palette')
  const font = pick('font')
  const scene = pick('scene')
  const style = pick('style')

  if (paletteIds.has(palette)) {
    look.palette = palette
  }
  if (fontIds.has(font)) {
    look.font = font
  }
  if (sceneIds.has(scene)) {
    look.scene = scene
    if (query.get('scene') !== null) {
      look.scenePicked = true
    }
  }
  if (styleIds.has(style)) {
    look.style = style
  }

  look.density = numberOr(pick('density'), look.density)
  look.velocity = numberOr(pick('velocity'), look.velocity)
  look.opacity = numberOr(pick('opacity'), look.opacity)

  return look
}

export function serializeLook(look) {
  const query = new URLSearchParams()
  query.set('palette', look.palette)
  query.set('font', look.font)
  query.set('scene', look.scene)
  query.set('style', look.style)
  query.set('density', String(look.density))
  query.set('velocity', String(look.velocity))
  query.set('opacity', String(look.opacity))
  return query.toString()
}
