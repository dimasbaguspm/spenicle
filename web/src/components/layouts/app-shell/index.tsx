import { useRouterState } from '@tanstack/react-router'

import { RouteFocus } from '@/components/layouts/app-shell/route-focus'

import { PrivateShell } from '@/components/layouts/private-shell'
import { UpdatePrompt } from '@/components/layouts/update-prompt'
import { PublicShell } from '@/components/layouts/public-shell'
import { hasSession } from '@/lib/session'
import { openPaths } from '@/lib/guard'

/**
 * Two shells, one switch: a browser with no session gets the claim or sign-in plate and nothing else
 * — the wizard included, because it is not a place to wander from — and a signed-in one gets the
 * chrome. The route tree is the same either way.
 */
export function AppShell() {
  const path = useRouterState({ select: (state) => state.location.pathname })
  const signedIn = hasSession() && !openPaths.has(path)

  return (
    <>
      <RouteFocus />
      {signedIn ? <PrivateShell /> : <PublicShell />}
      <UpdatePrompt />
    </>
  )
}
