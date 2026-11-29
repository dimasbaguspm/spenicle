const prefix = 'spenicle.tour.'

/** A tour is a fact about this browser, not about the ledger, so it lives here and not in the API. */
export function seenTour(id: string): boolean {
  try {
    return localStorage.getItem(prefix + id) === 'seen'
  } catch {
    return true
  }
}

export function markTourSeen(id: string): void {
  try {
    localStorage.setItem(prefix + id, 'seen')
  } catch {
    // a browser that refuses storage simply sees the tour again
  }
}
