import { useParams } from '@tanstack/react-router'

import { EntityAnalytics } from '@/routes/entity-analytics'

/** One payee's own analytics: its months, and the six behind the six on screen. */
export function PayeeAnalyticsPage() {
  const { ref } = useParams({ from: '/manage/payees/$ref/analytics' })

  return <EntityAnalytics scope="payee" ref={ref} />
}
