import type { PaletteId } from '@/shared/theme/palettes'

type ThemePreviewProps = {
  theme: 'light' | 'dark'
  palette: PaletteId
}

/**
 * One miniature sheet painted by the real semantic tokens under a scoped
 * `data-theme` + `data-palette` pair, so a picker card can never show a colour
 * that differs from the screen it promises.
 */
export function ThemePreview({ theme, palette }: ThemePreviewProps) {
  return (
    <span data-theme={theme} data-palette={palette} className="bg-surface block space-y-2 p-2.5">
      <span className="flex items-center justify-between">
        <span className="bg-text block h-1.5 w-9 rounded-full opacity-70" />
        <span className="bg-primary block size-2 rounded-full" />
      </span>
      <span className="bg-text-muted block h-1 w-14 rounded-full opacity-50" />
      <span className="flex items-end gap-1">
        <span className="bg-primary block h-3.5 w-1.5 rounded-sm" />
        <span className="bg-accent block h-5 w-1.5 rounded-sm" />
        <span className="bg-primary block h-2.5 w-1.5 rounded-sm opacity-50" />
      </span>
    </span>
  )
}
