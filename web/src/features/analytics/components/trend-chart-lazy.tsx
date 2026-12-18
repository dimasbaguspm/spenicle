import { lazy, Suspense } from 'react'

import type { TrendSeries } from './trend-chart'

const Chart = lazy(async () => {
  const module = await import('./trend-chart')

  return { default: module.TrendChart }
})

export function TrendChartLazy({
  labels,
  series,
  units,
  height = 'h-56',
  zero = false,
}: {
  labels: readonly string[]
  series: readonly TrendSeries[]
  units: number
  height?: string | undefined
  zero?: boolean | undefined
}) {
  return (
    <Suspense fallback={<div aria-hidden="true" className={height} />}>
      <Chart labels={labels} series={series} units={units} height={height} zero={zero} />
    </Suspense>
  )
}
