import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'

import { useBroadcastStorage } from '@/shared/hooks/use-broadcast-storage'
import { storageKeys } from '@/shared/constant/storage'
import {
  activeProfile,
  activeScene,
  defaultProfile,
  parseAtmosphere,
  serializeAtmosphere,
  type SceneId,
  type SceneProfile,
  type SceneStyleId,
  type StoredAtmosphere,
} from '@/shared/theme/atmosphere'
import type { PaletteId } from '@/shared/theme/palettes'
import { palettes } from '@/shared/theme/palettes'

import { usePalette } from './palette-provider'

export type ProfileControl = 'density' | 'velocity' | 'opacity'

type AtmosphereState = {
  scene: SceneId
  profile: SceneProfile
  defaults: SceneProfile
  isDefault: boolean
  hasStored: boolean
  setScene: (next: SceneId) => void
  setStyle: (next: SceneStyleId) => void
  setControl: (key: ProfileControl, value: number) => void
  resetScene: () => void
  resetAll: () => void
}

const AtmosphereContext = createContext<AtmosphereState | undefined>(undefined)

export function useAtmosphere(): AtmosphereState {
  const value = useContext(AtmosphereContext)

  if (value === undefined) {
    throw new Error('useAtmosphere is only available inside <AtmosphereProvider>')
  }

  return value
}

function paletteScene(palette: PaletteId): SceneId {
  return palettes.find((option) => option.id === palette)?.scene ?? 'embers'
}

function clamp(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

function writeProfile(
  current: StoredAtmosphere | null,
  scene: SceneId,
  profile: SceneProfile,
): StoredAtmosphere {
  return {
    scene,
    profiles: { ...current?.profiles, [scene]: profile },
  }
}

/**
 * One device-local background choice. The palette still supplies the colours; this
 * provider owns which scene, its style and the three fine-tuning values. With no
 * stored choice the scene follows the palette's suggested scene until the user
 * picks or tunes one.
 */
export function AtmosphereProvider({ children }: { children: ReactNode }) {
  const { palette } = usePalette()
  const fallbackScene = paletteScene(palette)
  const [stored, setStored] = useBroadcastStorage<StoredAtmosphere | null>(
    storageKeys.atmosphere,
    parseAtmosphere,
    serializeAtmosphere,
  )

  const scene = activeScene(stored, fallbackScene)
  const profile = activeProfile(stored, scene)
  const defaults = defaultProfile(scene)

  const setScene = useCallback(
    (next: SceneId) => {
      setStored((current) => ({
        scene: next,
        profiles: current?.profiles ?? {},
      }))
    },
    [setStored],
  )

  const updateProfile = useCallback(
    (change: (current: SceneProfile) => SceneProfile) => {
      setStored((current) => {
        const active = activeScene(current, fallbackScene)
        const currentProfile = activeProfile(current, active)

        return writeProfile(current, active, change(currentProfile))
      })
    },
    [fallbackScene, setStored],
  )

  const setStyle = useCallback(
    (style: SceneStyleId) => {
      updateProfile((current) => ({ ...current, style }))
    },
    [updateProfile],
  )

  const setControl = useCallback(
    (key: ProfileControl, value: number) => {
      updateProfile((current) => ({ ...current, [key]: clamp(value) }))
    },
    [updateProfile],
  )

  const resetScene = useCallback(() => {
    setStored((current) => {
      const active = activeScene(current, fallbackScene)
      const profiles = { ...current?.profiles }
      delete profiles[active]

      return { scene: active, profiles }
    })
  }, [fallbackScene, setStored])

  const resetAll = useCallback(() => {
    setStored(null)
  }, [setStored])

  const isDefault =
    profile.style === defaults.style &&
    profile.density === defaults.density &&
    profile.velocity === defaults.velocity &&
    profile.opacity === defaults.opacity
  const hasStored = stored !== null

  const value = useMemo<AtmosphereState>(
    () => ({
      scene,
      profile,
      defaults,
      isDefault,
      hasStored,
      setScene,
      setStyle,
      setControl,
      resetScene,
      resetAll,
    }),
    [
      scene,
      profile,
      defaults,
      isDefault,
      hasStored,
      setScene,
      setStyle,
      setControl,
      resetScene,
      resetAll,
    ],
  )

  return <AtmosphereContext.Provider value={value}>{children}</AtmosphereContext.Provider>
}
