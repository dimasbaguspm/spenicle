export type SceneCategory = 'cosmos' | 'weather' | 'water' | 'nature' | 'earth' | 'light'

export type SceneId =
  | 'embers'
  | 'sparks'
  | 'bokeh'
  | 'grain'
  | 'aurora'
  | 'rain'
  | 'petals'
  | 'neon-rain'
  | 'waves'
  | 'fireflies'
  | 'prism'
  | 'mist'
  | 'snow'
  | 'downpour'
  | 'dunes'
  | 'daybreak'
  | 'afterglow'
  | 'stars'
  | 'moon'
  | 'orbit'
  | 'sun'
  | 'flare'
  | 'aura'
  | 'lava'
  | 'tree'
  | 'branch'
  | 'leaves'
  | 'droplets'
  | 'ice'

export type SceneStyleId = 'minimal' | 'glassy' | 'organic' | 'graphic'

export type SceneProfile = {
  style: SceneStyleId
  density: number
  velocity: number
  opacity: number
}

export type SceneDefinition = SceneProfile & {
  id: SceneId
  category: SceneCategory
}

export type StoredAtmosphere = {
  scene: SceneId
  profiles: Partial<Record<SceneId, SceneProfile>>
}

export const sceneCategories: readonly SceneCategory[] = [
  'cosmos',
  'weather',
  'water',
  'nature',
  'earth',
  'light',
]

export const sceneStyleIds: readonly SceneStyleId[] = ['minimal', 'glassy', 'organic', 'graphic']

/** Stable catalogue order; ids are storage keys, never reorder or rename them. */
export const scenes: readonly SceneDefinition[] = [
  { id: 'embers', category: 'earth', style: 'organic', density: 45, velocity: 45, opacity: 55 },
  { id: 'sparks', category: 'earth', style: 'graphic', density: 45, velocity: 55, opacity: 55 },
  { id: 'bokeh', category: 'light', style: 'glassy', density: 45, velocity: 35, opacity: 50 },
  { id: 'grain', category: 'light', style: 'minimal', density: 55, velocity: 30, opacity: 40 },
  { id: 'aurora', category: 'weather', style: 'organic', density: 50, velocity: 35, opacity: 55 },
  { id: 'rain', category: 'weather', style: 'organic', density: 50, velocity: 55, opacity: 50 },
  { id: 'petals', category: 'nature', style: 'organic', density: 45, velocity: 45, opacity: 50 },
  { id: 'neon-rain', category: 'light', style: 'glassy', density: 50, velocity: 55, opacity: 55 },
  { id: 'waves', category: 'water', style: 'organic', density: 45, velocity: 35, opacity: 50 },
  { id: 'fireflies', category: 'nature', style: 'organic', density: 40, velocity: 45, opacity: 55 },
  { id: 'prism', category: 'light', style: 'glassy', density: 45, velocity: 35, opacity: 50 },
  { id: 'mist', category: 'weather', style: 'minimal', density: 50, velocity: 30, opacity: 45 },
  { id: 'snow', category: 'weather', style: 'organic', density: 55, velocity: 40, opacity: 55 },
  { id: 'downpour', category: 'weather', style: 'organic', density: 55, velocity: 55, opacity: 50 },
  { id: 'dunes', category: 'earth', style: 'graphic', density: 45, velocity: 25, opacity: 45 },
  { id: 'daybreak', category: 'light', style: 'glassy', density: 45, velocity: 30, opacity: 50 },
  { id: 'afterglow', category: 'light', style: 'glassy', density: 50, velocity: 35, opacity: 50 },
  { id: 'stars', category: 'cosmos', style: 'minimal', density: 55, velocity: 35, opacity: 52 },
  { id: 'moon', category: 'cosmos', style: 'glassy', density: 45, velocity: 30, opacity: 50 },
  { id: 'orbit', category: 'cosmos', style: 'glassy', density: 45, velocity: 35, opacity: 52 },
  { id: 'sun', category: 'cosmos', style: 'glassy', density: 40, velocity: 25, opacity: 50 },
  { id: 'flare', category: 'cosmos', style: 'glassy', density: 40, velocity: 40, opacity: 48 },
  { id: 'aura', category: 'light', style: 'organic', density: 45, velocity: 30, opacity: 50 },
  { id: 'lava', category: 'earth', style: 'organic', density: 45, velocity: 40, opacity: 50 },
  { id: 'tree', category: 'nature', style: 'organic', density: 40, velocity: 30, opacity: 52 },
  { id: 'branch', category: 'nature', style: 'organic', density: 38, velocity: 30, opacity: 50 },
  { id: 'leaves', category: 'nature', style: 'organic', density: 45, velocity: 45, opacity: 50 },
  { id: 'droplets', category: 'water', style: 'glassy', density: 45, velocity: 45, opacity: 50 },
  { id: 'ice', category: 'water', style: 'glassy', density: 45, velocity: 30, opacity: 50 },
]

const defaultScene: SceneDefinition = scenes[0] as SceneDefinition

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && scenes.some((scene) => scene.id === value)
}

export function isSceneStyleId(value: unknown): value is SceneStyleId {
  return typeof value === 'string' && sceneStyleIds.includes(value as SceneStyleId)
}

export function sceneDefinition(id: SceneId): SceneDefinition {
  return scenes.find((scene) => scene.id === id) ?? defaultScene
}

export function defaultProfile(id: SceneId): SceneProfile {
  const scene = sceneDefinition(id)

  return {
    style: scene.style,
    density: scene.density,
    velocity: scene.velocity,
    opacity: scene.opacity,
  }
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

function sanitizeProfile(raw: unknown, scene: SceneId): SceneProfile {
  const fallback = defaultProfile(scene)

  if (typeof raw !== 'object' || raw === null) {
    return fallback
  }

  const candidate = raw as Record<string, unknown>
  const pick = (key: 'density' | 'velocity' | 'opacity'): number => {
    const value = candidate[key]

    return typeof value === 'number' && Number.isFinite(value) ? clampPercent(value) : fallback[key]
  }

  return {
    style: isSceneStyleId(candidate.style) ? candidate.style : fallback.style,
    density: pick('density'),
    velocity: pick('velocity'),
    opacity: pick('opacity'),
  }
}

export function parseAtmosphere(raw: string | null): StoredAtmosphere | null {
  if (raw === null || raw.trim() === '') {
    return null
  }

  try {
    const parsed = JSON.parse(raw) as unknown

    if (typeof parsed !== 'object' || parsed === null) {
      return null
    }

    const value = parsed as Record<string, unknown>
    if (!isSceneId(value.scene)) {
      return null
    }

    const profiles: Partial<Record<SceneId, SceneProfile>> = {}
    if (typeof value.profiles === 'object' && value.profiles !== null) {
      for (const [id, profile] of Object.entries(value.profiles)) {
        if (isSceneId(id)) {
          profiles[id] = sanitizeProfile(profile, id)
        }
      }
    }

    return { scene: value.scene, profiles }
  } catch {
    return null
  }
}

export function serializeAtmosphere(value: StoredAtmosphere | null): string | null {
  return value === null ? null : JSON.stringify({ version: 1, ...value })
}

export function activeScene(stored: StoredAtmosphere | null, fallback: SceneId): SceneId {
  return stored?.scene ?? fallback
}

export function activeProfile(stored: StoredAtmosphere | null, scene: SceneId): SceneProfile {
  return stored?.profiles[scene] ?? defaultProfile(scene)
}

export function profileMatchesDefaults(scene: SceneId, profile: SceneProfile): boolean {
  const fallback = defaultProfile(scene)

  return (
    profile.style === fallback.style &&
    profile.density === fallback.density &&
    profile.velocity === fallback.velocity &&
    profile.opacity === fallback.opacity
  )
}
