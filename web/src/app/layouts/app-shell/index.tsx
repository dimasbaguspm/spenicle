import { useRouterState } from '@tanstack/react-router'

import { RouteFocus } from '@/app/layouts/app-shell/route-focus'
import { DrawerRouterProvider } from '@/app/providers'
import { PrivateShell } from '@/app/layouts/private-shell'
import { UpdatePrompt } from '@/app/layouts/update-prompt'
import { PublicShell } from '@/app/layouts/public-shell'
import { hasSession } from '@/shared/lib/session'
import { openPaths } from '@/shared/lib/guard'

/**
 * Two shells, one switch: a browser with no session gets the claim or sign-in plate and nothing else
 * — the wizard included, because it is not a place to wander from — and a signed-in one gets the
 * chrome. The route tree is the same either way.
 */
export function AppShell() {
  const path = useRouterState({ select: (state) => state.location.pathname })
  const signedIn = hasSession() && !openPaths.has(path)

  return (
    <DrawerRouterProvider>
      <RouteFocus />
      {signedIn ? <PrivateShell /> : <PublicShell />}
      <UpdatePrompt />
    </DrawerRouterProvider>
  )
}
