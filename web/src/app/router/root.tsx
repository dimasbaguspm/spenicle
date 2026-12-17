import { createRootRoute, redirect } from '@tanstack/react-router'

import { bootstrapKey } from '@/shared/api/bootstrap'
import { queryClient } from '@/shared/api/query'
import type { Bootstrap } from '@/shared/api/types'
import { landing } from '@/shared/lib/guard'
import { hasSession } from '@/shared/lib/session'
import { AppShell } from '@/app/layouts/app-shell'

export const rootRoute = createRootRoute({
  component: AppShell,
  beforeLoad: ({ location }) => {
    // the guard lives in the router, not in each screen; the instance's own answer decides whether
    // a browser holding nothing belongs on the sign-in screen or on the wizard
    const bootstrap = queryClient.getQueryData<Bootstrap>(bootstrapKey)
    const to = landing({
      pathname: location.pathname,
      signedIn: hasSession(),
      setupCompleted: bootstrap?.setup_completed ?? true,
    })

    if (to === undefined) {
      return
    }

    if (to === '/') {
      throw redirect({ to: '/' })
    }

    if (to === '/setup') {
      throw redirect({ to: '/setup' })
    }

    throw redirect({ to: '/dashboard' })
  },
})
