import { useNavigate, useParams, useSearch } from '@tanstack/react-router'

import { EntityAnalytics, type EntityRange } from '@/features/analytics'

/** One category's analytics: its months, both directions, and the window it is read over. */
export function CategoryAnalyticsPage() {
  const { ref } = useParams({ from: '/manage/categories/$ref/analytics' })
  const { range } = useSearch({ from: '/manage/categories/$ref/analytics' })
  const navigate = useNavigate({ from: '/manage/categories/$ref/analytics' })

  return (
    <EntityAnalytics
      scope="category"
      entityRef={ref}
      range={range ?? '12m'}
      onRange={(next: EntityRange) => {
        void navigate({ search: { range: next }, replace: true })
      }}
    />
  )
}
