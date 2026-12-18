export const ledgerViews = ['register', 'compact', 'cards'] as const

export type LedgerView = (typeof ledgerViews)[number]

export const defaultLedgerView: LedgerView = 'register'

export function isLedgerView(value: string | null | undefined): value is LedgerView {
  return value !== null && value !== undefined && ledgerViews.some((view) => view === value)
}
