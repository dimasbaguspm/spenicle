export const drawerKinds = [
  'entry-filters',
  'analytics-filters',
  'rates-filters',
  'activity-filters',
] as const

export type DrawerKind = (typeof drawerKinds)[number]

export type DrawerState = {
  drawer: DrawerKind
  drawerId: string
}

export type DrawerSearch = {
  drawer?: DrawerKind | undefined
  drawerId?: string | undefined
}

const refPattern = '[0-9a-f]{32}'
const entryDrawerIdPattern = new RegExp(`^(?:ledger|(?:account|category|payee)-${refPattern})$`)

function validDrawerId(kind: DrawerKind, id: string): boolean {
  if (kind === 'analytics-filters') {
    return id === 'analytics'
  }

  if (kind === 'rates-filters') {
    return id === 'rates'
  }

  if (kind === 'activity-filters') {
    return id === 'activity'
  }

  return entryDrawerIdPattern.test(id)
}

/** A URL is untrusted text: keep only a drawer kind and an id that belongs to it. */
export function drawerSearch(raw: Record<string, unknown>): DrawerSearch {
  const kind = drawerKinds.find((candidate) => candidate === raw.drawer)
  const id = typeof raw.drawerId === 'string' ? raw.drawerId : undefined

  if (kind === undefined || id === undefined || !validDrawerId(kind, id)) {
    return {}
  }

  return { drawer: kind, drawerId: id }
}

/** Compose the shared drawer params into a route's own search parser. */
export function withDrawerSearch<State extends object>(
  parse: (raw: Record<string, unknown>) => State,
): (raw: Record<string, unknown>) => State & DrawerSearch {
  return (raw) => ({ ...parse(raw), ...drawerSearch(raw) })
}

export function addDrawerParams<Search extends object>(
  search: Search,
  state: DrawerState,
): Search & DrawerState {
  return { ...search, ...state }
}

export function stripDrawerParams<Search extends object>(
  search: Search,
): Omit<Search, keyof DrawerSearch> {
  const next = { ...search } as unknown as Record<string, unknown>
  delete next.drawer
  delete next.drawerId

  return next as Omit<Search, keyof DrawerSearch>
}

export function drawerFromSearchStr(searchStr: string): DrawerState | undefined {
  const parsed = drawerSearch(Object.fromEntries(new URLSearchParams(searchStr)))

  if (parsed.drawer === undefined || parsed.drawerId === undefined) {
    return undefined
  }

  return { drawer: parsed.drawer, drawerId: parsed.drawerId }
}

export function hasDrawerParams(searchStr: string): boolean {
  const params = new URLSearchParams(searchStr)

  return params.has('drawer') || params.has('drawerId')
}
