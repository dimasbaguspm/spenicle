import { lazy, Suspense } from 'react'

import type { MoneyScale } from '@/shared/lib/money'

import type { FlowMonth } from '../model/overview'

/**
 * Recharts is the heaviest thing this client draws, and it used to be on the first load: the
 * dashboard and the entity reports render a chart, and both are eager screens, so the library
 * arrived with the shell. The chart is worth a frame of emptiness, not half a megabyte on the
 * register's first paint — the plate keeps its height, so nothing moves when the bars land.
 */
const Chart = lazy(async () => {
  const module = await import('./year-flow')

  return { default: module.YearFlow }
})

export function YearFlowLazy({
  months,
  scale,
  height = 'h-56',
}: {
  months: readonly FlowMonth[]
  scale: MoneyScale
  height?: string | undefined
}) {
  return (
    <Suspense fallback={<div aria-hidden="true" className={height} />}>
      <Chart months={months} scale={scale} height={height} />
    </Suspense>
  )
}
