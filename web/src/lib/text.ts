/** The one glyph a screen shows where the API sent nothing, exported so JSX never writes it. */
export const absent = '-'

/** `1048576` reads `1 MiB`: an upload limit is a fact a person should be able to check at a glance */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return absent
  }

  const units = ['B', 'KiB', 'MiB', 'GiB']
  let value = bytes
  let unit = 0

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }

  const rounded = unit === 0 ? String(value) : value.toFixed(value >= 10 ? 0 : 1)

  return `${rounded} ${units[unit]}`
}

/** What a wire field is, when it claims to be a string: trimmed, or nothing at all. */
export function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}
