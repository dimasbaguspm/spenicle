import { useParams } from '@tanstack/react-router'

import { EntityAnalytics } from '@/routes/entity-analytics'

/** One account's own analytics: what it moved, month by month. */
export function AccountAnalyticsPage() {
  const { ref } = useParams({ from: '/manage/accounts/$ref/analytics' })

  return <EntityAnalytics scope="account" ref={ref} />
}
