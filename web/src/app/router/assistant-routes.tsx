import { createRoute, lazyRouteComponent } from '@tanstack/react-router'

import { rootRoute } from './root'

const loadAssistant = () => import('@/features/assistant/pages/assistant')

const assistantRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/assistant',
  component: lazyRouteComponent(loadAssistant, 'AssistantPage'),
})

export const assistantRoutes = [assistantRoute] as const
