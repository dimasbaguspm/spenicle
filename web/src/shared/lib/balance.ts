export const balanceMask = '••••••'

/** Replace a balance figure with the shared mask when the browser asks to hide balances. */
export function maskBalance(value: string, hidden: boolean): string {
  return hidden ? balanceMask : value
}
