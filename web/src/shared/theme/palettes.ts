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

export type AtmosphereScene =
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

export type PaletteOption = {
  id: PaletteId
  labelKey: string
  captionKey: string
  scene: AtmosphereScene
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
]

export function isPaletteId(value: string | null | undefined): value is PaletteId {
  return value !== null && value !== undefined && palettes.some((palette) => palette.id === value)
}
