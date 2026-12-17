/** The palette is opened from more than its own trigger — the thumb bar's hub is one tap away. */
let opener: (() => void) | undefined

/** The host owns the open state; it is the only one that registers. */
export function setPaletteOpener(next: (() => void) | undefined): void {
  opener = next
}

export function openPalette(): void {
  opener?.()
}
