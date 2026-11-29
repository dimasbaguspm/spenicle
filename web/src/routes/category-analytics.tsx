import { useParams } from '@tanstack/react-router'

import { EntityAnalytics } from '@/routes/entity-analytics'

/** One category's own analytics: what it filed, month by month. */
export function CategoryAnalyticsPage() {
  const { ref } = useParams({ from: '/manage/categories/$ref/analytics' })

  return <EntityAnalytics scope="category" ref={ref} />
}
