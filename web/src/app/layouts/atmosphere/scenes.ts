import { palettes, type AtmosphereScene, type PaletteId } from '@/shared/theme/palettes'

/** The order is the shader's `uScene` branch: append, never reorder, when adding a palette. */
export const scenes: readonly AtmosphereScene[] = [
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
]

export function sceneIndex(palette: PaletteId): number {
  const scene = palettes.find((option) => option.id === palette)?.scene ?? 'embers'

  return scenes.indexOf(scene)
}
