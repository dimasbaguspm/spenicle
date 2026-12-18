export type FontId =
  | 'spenicle'
  | 'jakarta'
  | 'jakarta-editorial'
  | 'ledger'
  | 'journal'
  | 'studio'
  | 'clear'
  | 'system'

export type FontOption = {
  id: FontId
  labelKey: string
  captionKey: string
}

export const defaultFont: FontId = 'spenicle'

/** The curated typography pairs a browser may choose. Stacks live in `styles/fonts.css`. */
export const fonts: readonly FontOption[] = [
  {
    id: 'spenicle',
    labelKey: 'theme.fonts.spenicle',
    captionKey: 'theme.fonts.spenicleCaption',
  },
  {
    id: 'jakarta',
    labelKey: 'theme.fonts.jakarta',
    captionKey: 'theme.fonts.jakartaCaption',
  },
  {
    id: 'jakarta-editorial',
    labelKey: 'theme.fonts.jakartaEditorial',
    captionKey: 'theme.fonts.jakartaEditorialCaption',
  },
  {
    id: 'ledger',
    labelKey: 'theme.fonts.ledger',
    captionKey: 'theme.fonts.ledgerCaption',
  },
  {
    id: 'journal',
    labelKey: 'theme.fonts.journal',
    captionKey: 'theme.fonts.journalCaption',
  },
  {
    id: 'studio',
    labelKey: 'theme.fonts.studio',
    captionKey: 'theme.fonts.studioCaption',
  },
  {
    id: 'clear',
    labelKey: 'theme.fonts.clear',
    captionKey: 'theme.fonts.clearCaption',
  },
  {
    id: 'system',
    labelKey: 'theme.fonts.system',
    captionKey: 'theme.fonts.systemCaption',
  },
]

export function isFontId(value: string | null | undefined): value is FontId {
  return value !== null && value !== undefined && fonts.some((font) => font.id === value)
}
