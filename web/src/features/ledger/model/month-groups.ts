import type { EntryRow } from './row'

/** One calendar month of the register: its rows, and what they add up to. */
export type MonthGroup = {
  /** `2026-03`, which is the key a sticky bar keeps its place by */
  key: string
  label: string
  count: number
  /** the month's net in minor units, signed: spending is negative, so a month reads as one figure */
  total: bigint
  rows: EntryRow[]
}

/**
 * The register in chapters. A ledger is read a month at a time — that is the window a person
 * budgets in — so the list carries its own month breaks and each one states its verdict, which a
 * flat list of rows cannot. The rows arrive newest first and keep that order.
 */
export function monthGroups(rows: readonly EntryRow[], language: string): MonthGroup[] {
  const groups: MonthGroup[] = []

  for (const row of rows) {
    const key = row.iso.slice(0, 7)
    const open = groups.at(-1)

    if (open?.key === key) {
      open.rows.push(row)
      open.total += BigInt(row.baseMinor)
      open.count += 1
      continue
    }

    groups.push({
      key,
      label: monthName(key, language),
      count: 1,
      total: BigInt(row.baseMinor),
      rows: [row],
    })
  }

  return groups
}

/**
 * `2026-03` as `March 2026` — or `Maret 2026`. The bar says which month, the year is not negotiable,
 * and the name of the month is the reader's, which is why the language is passed in rather than
 * read off the device.
 */
function monthName(key: string, language: string): string {
  const [year = '', month = ''] = key.split('-')
  const date = new Date(Number(year), Number(month) - 1, 1)

  if (Number.isNaN(date.getTime())) {
    return key
  }

  return new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(date)
}
