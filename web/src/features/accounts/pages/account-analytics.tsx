import { useNavigate, useParams, useSearch } from '@tanstack/react-router'

import { EntityAnalytics, type EntityRange } from '@/features/analytics'

/** One account's analytics: its months, both directions, and the window it is read over. */
export function AccountAnalyticsPage() {
  const { ref } = useParams({ from: '/manage/accounts/$ref/analytics' })
  const { range, compare } = useSearch({ from: '/manage/accounts/$ref/analytics' })
  const navigate = useNavigate({ from: '/manage/accounts/$ref/analytics' })

  return (
    <EntityAnalytics
      scope="account"
      entityRef={ref}
      range={range ?? '12m'}
      compare={compare === 'previous'}
      onRange={(next: EntityRange) => {
        void navigate({
          search: { range: next, ...(compare === undefined ? {} : { compare }) },
          replace: true,
        })
      }}
      onCompare={(next) => {
        void navigate({
          search: { range: range ?? '12m', ...(next ? { compare: 'previous' as const } : {}) },
          replace: true,
        })
      }}
    />
  )
}
