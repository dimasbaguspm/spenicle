export type PaletteId =
  | 'spenicle'
  | 'dracula'
  | 'catppuccin'
  | 'gruvbox'
  | 'nord'
  | 'solarized'
  | 'rose-pine'
  | 'tokyo-night'

export type PaletteOption = {
  id: PaletteId
  labelKey: string
  captionKey: string
}

export const defaultPalette: PaletteId = 'spenicle'

/** The palettes a client may choose from. Colours live in `styles/palettes/*.css`. */
export const palettes: readonly PaletteOption[] = [
  {
    id: 'spenicle',
    labelKey: 'theme.palettes.spenicle',
    captionKey: 'theme.palettes.spenicleCaption',
  },
  {
    id: 'dracula',
    labelKey: 'theme.palettes.dracula',
    captionKey: 'theme.palettes.draculaCaption',
  },
  {
    id: 'catppuccin',
    labelKey: 'theme.palettes.catppuccin',
    captionKey: 'theme.palettes.catppuccinCaption',
  },
  {
    id: 'gruvbox',
    labelKey: 'theme.palettes.gruvbox',
    captionKey: 'theme.palettes.gruvboxCaption',
  },
  {
    id: 'nord',
    labelKey: 'theme.palettes.nord',
    captionKey: 'theme.palettes.nordCaption',
  },
  {
    id: 'solarized',
    labelKey: 'theme.palettes.solarized',
    captionKey: 'theme.palettes.solarizedCaption',
  },
  {
    id: 'rose-pine',
    labelKey: 'theme.palettes.rosePine',
    captionKey: 'theme.palettes.rosePineCaption',
  },
  {
    id: 'tokyo-night',
    labelKey: 'theme.palettes.tokyoNight',
    captionKey: 'theme.palettes.tokyoNightCaption',
  },
]

export function isPaletteId(value: string | null | undefined): value is PaletteId {
  return value !== null && value !== undefined && palettes.some((palette) => palette.id === value)
}
