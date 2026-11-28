import { useQuery } from '@tanstack/react-query'

import { getRateSheet } from '@/api/rates'

/** The sheet a day answers, with the days the instance has one for. */
export function useRateSheet(on: string) {
  return useQuery({
    queryKey: ['rates', 'sheet', on],
    queryFn: () => getRateSheet(on),
  })
}
