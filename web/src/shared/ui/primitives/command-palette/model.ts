import type { ReactNode } from 'react'

export type PaletteItem = {
  /** what the caller gets back when this row is taken: a promise, never a rendered path */
  key: string
  label: string
  /** the quiet tail: an account's kind, a payee's default category, a screen's section */
  hint?: string | undefined
  /** the heading this row sits under */
  group: string
  icon?: ReactNode | undefined
}

export type SearchablePaletteItem = {
  label: string
  hint?: string | undefined
  group: string
}

export type MatchRange = {
  start: number
  end: number
}

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

function scoreItem(item: SearchablePaletteItem, words: readonly string[]): number | undefined {
  const label = fold(item.label)
  const hint = fold(item.hint ?? '')
  const group = fold(item.group)
  const haystack = `${label} ${hint} ${group}`

  if (!words.every((word) => haystack.includes(word))) {
    return undefined
  }

  const query = words.join(' ')

  if (label === query) {
    return 0
  }

  if (label.startsWith(query)) {
    return 1
  }

  const inside = label.indexOf(query)

  if (inside >= 0) {
    return 2 + inside / 100
  }

  if (label.split(/\s+/).some((word) => word.startsWith(query))) {
    return 3
  }

  if (hint.startsWith(query)) {
    return 4
  }

  if (hint.includes(query)) {
    return 5
  }

  return group.includes(query) ? 6 : 7
}

/** Rank matches by where the needle appears, keeping the caller's order for equal scores. */
export function rankPaletteItems<T extends SearchablePaletteItem>(
  items: readonly T[],
  needle: string,
): T[] {
  const words = fold(needle.trim()).split(/\s+/).filter(Boolean)

  if (words.length === 0) {
    return [...items]
  }

  return items
    .map((item, index) => ({ item, index, score: scoreItem(item, words) }))
    .filter(
      (entry): entry is { item: T; index: number; score: number } => entry.score !== undefined,
    )
    .toSorted((left, right) => left.score - right.score || left.index - right.index)
    .map((entry) => entry.item)
}

/** The part of a label the needle matched, folded so accents still find the word. */
export function matchRange(label: string, needle: string): MatchRange | undefined {
  const query = fold(needle.trim())

  if (query === '') {
    return undefined
  }

  const direct = label.toLowerCase().indexOf(needle.trim().toLowerCase())

  if (direct >= 0) {
    return { start: direct, end: direct + needle.trim().length }
  }

  let folded = ''
  const positions: number[] = []

  for (let index = 0; index < label.length; index += 1) {
    const part = fold(label[index] ?? '')

    for (const character of part) {
      folded += character
      positions.push(index)
    }
  }

  const found = folded.indexOf(query)

  if (found < 0) {
    return undefined
  }

  const last = positions[found + query.length - 1]

  return last === undefined ? undefined : { start: positions[found] ?? 0, end: last + 1 }
}
