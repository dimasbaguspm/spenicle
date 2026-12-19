import type { SceneId } from '@/shared/theme/atmosphere'

import { sceneGlsl as afterglow } from './afterglow'
import { sceneGlsl as aura } from './aura'
import { sceneGlsl as aurora } from './aurora'
import { sceneGlsl as bokeh } from './bokeh'
import { sceneGlsl as branch } from './branch'
import { sceneGlsl as daybreak } from './daybreak'
import { sceneGlsl as downpour } from './downpour'
import { sceneGlsl as droplets } from './droplets'
import { sceneGlsl as dunes } from './dunes'
import { sceneGlsl as embers } from './embers'
import { sceneGlsl as fireflies } from './fireflies'
import { sceneGlsl as flare } from './flare'
import { sceneGlsl as grain } from './grain'
import { sceneGlsl as ice } from './ice'
import { sceneGlsl as lava } from './lava'
import { sceneGlsl as leaves } from './leaves'
import { sceneGlsl as mist } from './mist'
import { sceneGlsl as moon } from './moon'
import { sceneGlsl as neonRain } from './neon-rain'
import { sceneGlsl as orbit } from './orbit'
import { sceneGlsl as petals } from './petals'
import { sceneGlsl as prism } from './prism'
import { sceneGlsl as rain } from './rain'
import { sceneGlsl as snow } from './snow'
import { sceneGlsl as sparks } from './sparks'
import { sceneGlsl as stars } from './stars'
import { sceneGlsl as sun } from './sun'
import { sceneGlsl as tree } from './tree'
import { sceneGlsl as waves } from './waves'

export const sceneSources: Record<SceneId, string> = {
  embers,
  sparks,
  bokeh,
  grain,
  aurora,
  rain,
  petals,
  'neon-rain': neonRain,
  waves,
  fireflies,
  prism,
  mist,
  snow,
  downpour,
  dunes,
  daybreak,
  afterglow,
  stars,
  moon,
  orbit,
  sun,
  flare,
  aura,
  lava,
  tree,
  branch,
  leaves,
  droplets,
  ice,
}
