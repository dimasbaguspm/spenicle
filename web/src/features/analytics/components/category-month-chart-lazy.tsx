import { lazy, Suspense } from 'react'

import type { CategoryMonthSeries } from '../model/reports'
import type { CategoryChartMode } from './category-month-chart'

const Chart = lazy(async () => {
  const module = await import('./category-month-chart')

  return { default: module.CategoryMonthChart }
})

export function CategoryMonthChartLazy({
  labels,
  series,
  units,
  mode = 'bars',
  height = 'h-64',
}: {
  labels: readonly string[]
  series: readonly CategoryMonthSeries[]
  units: number
  mode?: CategoryChartMode | undefined
  height?: string | undefined
}) {
  return (
    <Suspense fallback={<div aria-hidden="true" className={height} />}>
      <Chart labels={labels} series={series} units={units} mode={mode} height={height} />
    </Suspense>
  )
}
