import { useNavigate, useParams, useSearch } from '@tanstack/react-router'

import { EntityAnalytics, type EntityRange } from '@/features/analytics'

/** One payee's analytics: its months, both directions, and the window it is read over. */
export function PayeeAnalyticsPage() {
  const { ref } = useParams({ from: '/manage/payees/$ref/analytics' })
  const { range } = useSearch({ from: '/manage/payees/$ref/analytics' })
  const navigate = useNavigate({ from: '/manage/payees/$ref/analytics' })

  return (
    <EntityAnalytics
      scope="payee"
      entityRef={ref}
      range={range ?? '12m'}
      onRange={(next: EntityRange) => {
        void navigate({ search: { range: next }, replace: true })
      }}
    />
  )
}
