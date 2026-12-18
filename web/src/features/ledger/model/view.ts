import { storageKeys } from '@/shared/constant/storage'

export const ledgerViews = ['register', 'compact', 'cards'] as const

export type LedgerView = (typeof ledgerViews)[number]

export const defaultLedgerView: LedgerView = 'register'

export function isLedgerView(value: string | null | undefined): value is LedgerView {
  return value !== null && value !== undefined && ledgerViews.some((view) => view === value)
}

export function readLedgerView(): LedgerView {
  try {
    const stored = window.localStorage.getItem(storageKeys.ledgerView)

    return isLedgerView(stored) ? stored : defaultLedgerView
  } catch {
    return defaultLedgerView
  }
}

export function writeLedgerView(view: LedgerView): void {
  try {
    window.localStorage.setItem(storageKeys.ledgerView, view)
  } catch {
    /* a refused write only costs the preference at the next load */
  }
}
