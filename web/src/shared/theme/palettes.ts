import type { SceneId } from './atmosphere'

export type PaletteId =
  | 'spenicle'
  | 'dracula'
  | 'catppuccin'
  | 'gruvbox'
  | 'nord'
  | 'solarized'
  | 'rose-pine'
  | 'tokyo-night'
  | 'kanagawa'
  | 'everforest'
  | 'monokai'
  | 'ayu'
  | 'snowfall'
  | 'rainfall'
  | 'terracotta'
  | 'daybreak'
  | 'afterglow'
  | 'midnight'
  | 'moonlit'
  | 'meadow'
  | 'riviera'
  | 'cinder'
  | 'velvet'
  | 'harbor'

export type AtmosphereScene = SceneId

export type PaletteOption = {
  id: PaletteId
  labelKey: string
  captionKey: string
  scene: SceneId
}

export const defaultPalette: PaletteId = 'spenicle'

/** The palettes a client may choose from. Colours live in `styles/palettes/*.css`. */
export const palettes: readonly PaletteOption[] = [
  {
    id: 'spenicle',
    labelKey: 'theme.palettes.spenicle',
    captionKey: 'theme.palettes.spenicleCaption',
    scene: 'embers',
  },
  {
    id: 'dracula',
    labelKey: 'theme.palettes.dracula',
    captionKey: 'theme.palettes.draculaCaption',
    scene: 'sparks',
  },
  {
    id: 'catppuccin',
    labelKey: 'theme.palettes.catppuccin',
    captionKey: 'theme.palettes.catppuccinCaption',
    scene: 'bokeh',
  },
  {
    id: 'gruvbox',
    labelKey: 'theme.palettes.gruvbox',
    captionKey: 'theme.palettes.gruvboxCaption',
    scene: 'grain',
  },
  {
    id: 'nord',
    labelKey: 'theme.palettes.nord',
    captionKey: 'theme.palettes.nordCaption',
    scene: 'aurora',
  },
  {
    id: 'solarized',
    labelKey: 'theme.palettes.solarized',
    captionKey: 'theme.palettes.solarizedCaption',
    scene: 'rain',
  },
  {
    id: 'rose-pine',
    labelKey: 'theme.palettes.rosePine',
    captionKey: 'theme.palettes.rosePineCaption',
    scene: 'petals',
  },
  {
    id: 'tokyo-night',
    labelKey: 'theme.palettes.tokyoNight',
    captionKey: 'theme.palettes.tokyoNightCaption',
    scene: 'neon-rain',
  },
  {
    id: 'kanagawa',
    labelKey: 'theme.palettes.kanagawa',
    captionKey: 'theme.palettes.kanagawaCaption',
    scene: 'waves',
  },
  {
    id: 'everforest',
    labelKey: 'theme.palettes.everforest',
    captionKey: 'theme.palettes.everforestCaption',
    scene: 'fireflies',
  },
  {
    id: 'monokai',
    labelKey: 'theme.palettes.monokai',
    captionKey: 'theme.palettes.monokaiCaption',
    scene: 'prism',
  },
  {
    id: 'ayu',
    labelKey: 'theme.palettes.ayu',
    captionKey: 'theme.palettes.ayuCaption',
    scene: 'mist',
  },
  {
    id: 'snowfall',
    labelKey: 'theme.palettes.snowfall',
    captionKey: 'theme.palettes.snowfallCaption',
    scene: 'snow',
  },
  {
    id: 'rainfall',
    labelKey: 'theme.palettes.rainfall',
    captionKey: 'theme.palettes.rainfallCaption',
    scene: 'downpour',
  },
  {
    id: 'terracotta',
    labelKey: 'theme.palettes.terracotta',
    captionKey: 'theme.palettes.terracottaCaption',
    scene: 'dunes',
  },
  {
    id: 'daybreak',
    labelKey: 'theme.palettes.daybreak',
    captionKey: 'theme.palettes.daybreakCaption',
    scene: 'daybreak',
  },
  {
    id: 'afterglow',
    labelKey: 'theme.palettes.afterglow',
    captionKey: 'theme.palettes.afterglowCaption',
    scene: 'afterglow',
  },
  {
    id: 'midnight',
    labelKey: 'theme.palettes.midnight',
    captionKey: 'theme.palettes.midnightCaption',
    scene: 'stars',
  },
  {
    id: 'moonlit',
    labelKey: 'theme.palettes.moonlit',
    captionKey: 'theme.palettes.moonlitCaption',
    scene: 'moon',
  },
  {
    id: 'meadow',
    labelKey: 'theme.palettes.meadow',
    captionKey: 'theme.palettes.meadowCaption',
    scene: 'leaves',
  },
  {
    id: 'riviera',
    labelKey: 'theme.palettes.riviera',
    captionKey: 'theme.palettes.rivieraCaption',
    scene: 'sun',
  },
  {
    id: 'cinder',
    labelKey: 'theme.palettes.cinder',
    captionKey: 'theme.palettes.cinderCaption',
    scene: 'lava',
  },
  {
    id: 'velvet',
    labelKey: 'theme.palettes.velvet',
    captionKey: 'theme.palettes.velvetCaption',
    scene: 'flare',
  },
  {
    id: 'harbor',
    labelKey: 'theme.palettes.harbor',
    captionKey: 'theme.palettes.harborCaption',
    scene: 'droplets',
  },
]

export function isPaletteId(value: string | null | undefined): value is PaletteId {
  return value !== null && value !== undefined && palettes.some((palette) => palette.id === value)
}
