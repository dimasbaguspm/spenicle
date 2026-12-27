import { createRouter } from '@tanstack/react-router'

import { accountsRoutes } from './accounts-routes'
import { assistantRoutes } from './assistant-routes'
import { accessRoutes } from './access-routes'
import { entryRoutes } from './entry-routes'
import { manageRoutes } from './manage-routes'
import { rootRoute } from './root'

export const routeTree = rootRoute.addChildren([
  ...entryRoutes,
  ...accountsRoutes,
  ...manageRoutes,
  ...accessRoutes,
  ...assistantRoutes,
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  // the screen column animates its own arrival; capturing the root would freeze the atmosphere
  defaultViewTransition: false,
  // back is how a phone returns from a detail screen, and it has to land where the reader left
  // the register rather than at its first row
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation is always an interface
  interface Register {
    router: typeof router
  }
}
