import { useRouterState } from '@tanstack/react-router'

import { RouteFocus } from '@/app/layouts/app-shell/route-focus'
import { DrawerRouterProvider } from '@/app/providers'
import { PrivateShell } from '@/app/layouts/private-shell'
import { UpdatePrompt } from '@/app/layouts/update-prompt'
import { PublicShell } from '@/app/layouts/public-shell'
import { hasSession } from '@/shared/lib/session'
import { openPaths } from '@/shared/lib/guard'

/** Onboarding is one focused page even for a signed-in browser: no chrome while learning the map. */
const focusedPaths = new Set(['/welcome'])

/**
 * Two shells, one switch: a browser with no session gets the claim or sign-in plate and nothing else
 * — the wizard included, because it is not a place to wander from — and a signed-in one gets the
 * chrome, except the first-run tour which stays focused. The route tree is the same either way.
 */
export function AppShell() {
  // A primitive selector keeps every route and drawer change from re-rendering the shell;
  // only crossing between the signed-in and public shells flips this boolean.
  const signedIn = useRouterState({
    select: (state) =>
      hasSession() &&
      !openPaths.has(state.location.pathname) &&
      !focusedPaths.has(state.location.pathname),
  })

  return (
    <DrawerRouterProvider>
      <RouteFocus />
      {signedIn ? <PrivateShell /> : <PublicShell />}
      <UpdatePrompt />
    </DrawerRouterProvider>
  )
}
