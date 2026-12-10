/**
 * The one screen a visitor without a session may see, plus the wizard that a fresh instance has
 * nothing else to show. `/setup` is open because `POST /api/setup` is root-only: the wizard asks for
 * the password the boot printed, exchanges it for a session and only then claims the ledger, so a
 * browser holding no credential still needs a door to that form.
 */
export const openPaths = new Set(['/', '/setup'])

/** The three screens the guard can send a request to. */
export type Landing = '/' | '/dashboard' | '/setup'

export type Door = {
  pathname: string
  /** this browser's memory of the last sign-in answer; the cookie itself is unreadable */
  signedIn: boolean
  /** from `GET /api/bootstrap`; a boot that has not answered yet is treated as claimed */
  setupCompleted: boolean
}

/**
 * Where a request for `pathname` lands, or `undefined` when the screen it names may render.
 *
 * A claimed instance behaves exactly as it did before the wizard was reachable without a session:
 * a stranger lands on the sign-in screen and a session lands on the dashboard. A fresh one has
 * nowhere else to go, so both of them land on the wizard.
 */
export function landing({ pathname, signedIn, setupCompleted }: Door): Landing | undefined {
  if (signedIn) {
    if (pathname === '/') {
      return setupCompleted ? '/dashboard' : '/setup'
    }

    return pathname === '/setup' && setupCompleted ? '/dashboard' : undefined
  }

  if (pathname === '/setup') {
    return setupCompleted ? '/' : undefined
  }

  if (pathname === '/') {
    return setupCompleted ? undefined : '/setup'
  }

  return setupCompleted ? '/' : '/setup'
}
