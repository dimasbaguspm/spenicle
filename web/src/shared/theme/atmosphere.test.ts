import { describe, expect, it } from 'vitest'

import {
  activeProfile,
  activeScene,
  defaultProfile,
  parseAtmosphere,
  profileMatchesDefaults,
  sceneDefinition,
  scenes,
  sceneStyleIds,
  serializeAtmosphere,
} from './atmosphere'

describe('atmosphere catalogue', () => {
  it('publishes unique scene ids with valid defaults', () => {
    expect(scenes).toHaveLength(29)
    expect(new Set(scenes.map((scene) => scene.id)).size).toBe(scenes.length)

    for (const scene of scenes) {
      for (const key of ['density', 'velocity', 'opacity'] as const) {
        expect(scene[key]).toBeGreaterThanOrEqual(0)
        expect(scene[key]).toBeLessThanOrEqual(100)
      }

      expect(sceneStyleIds).toContain(scene.style)
    }
  })

  it('has the requested new scenes alongside the existing ones', () => {
    const ids = scenes.map((scene) => scene.id)

    for (const id of [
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
      'snow',
    ]) {
      expect(ids).toContain(id)
    }
  })

  it('returns a fresh profile copy for a scene', () => {
    const profile = defaultProfile('orbit')
    profile.density = 0

    expect(defaultProfile('orbit').density).toBe(sceneDefinition('orbit').density)
  })
})

describe('atmosphere storage', () => {
  it('round-trips a valid profile and ignores unknown scene entries', () => {
    const stored = {
      scene: 'orbit' as const,
      profiles: {
        orbit: { style: 'graphic' as const, density: 71, velocity: 22, opacity: 63 },
        unknown: { style: 'minimal', density: 1, velocity: 1, opacity: 1 },
      },
    }

    const parsed = parseAtmosphere(serializeAtmosphere(stored))

    expect(parsed).toStrictEqual({
      scene: 'orbit',
      profiles: {
        orbit: { style: 'graphic', density: 71, velocity: 22, opacity: 63 },
      },
    })
  })

  it('falls back to null for missing, broken or unknown data', () => {
    expect(parseAtmosphere(null)).toBeNull()
    expect(parseAtmosphere('')).toBeNull()
    expect(parseAtmosphere('{')).toBeNull()
    expect(parseAtmosphere('{"scene":"unknown"}')).toBeNull()
  })

  it('clamps out-of-range values and repairs invalid fields', () => {
    const parsed = parseAtmosphere(
      JSON.stringify({
        scene: 'snow',
        profiles: {
          snow: { style: 'nope', density: 999, velocity: -4, opacity: 'bad' },
        },
      }),
    )

    expect(parsed?.profiles.snow).toStrictEqual({
      style: 'organic',
      density: 100,
      velocity: 0,
      opacity: 55,
    })
  })

  it('derives the active scene and profile from fallback defaults', () => {
    expect(activeScene(null, 'leaves')).toBe('leaves')
    expect(activeScene({ scene: 'moon', profiles: {} }, 'leaves')).toBe('moon')
    expect(activeProfile(null, 'moon')).toStrictEqual(defaultProfile('moon'))
    expect(profileMatchesDefaults('moon', defaultProfile('moon'))).toBe(true)
    expect(profileMatchesDefaults('moon', { ...defaultProfile('moon'), density: 0 })).toBe(false)
  })
})
