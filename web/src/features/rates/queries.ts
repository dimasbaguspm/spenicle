import { useQuery } from '@tanstack/react-query'

import { getRate, getRateSheet } from './api'

/** The sheet a day answers, with the days the instance has one for. */
export function useRateSheet(on: string) {
  return useQuery({
    queryKey: ['rates', 'sheet', on],
    queryFn: () => getRateSheet(on),
  })
}

/** One pair on a day, only when both sides are real and different currencies. */
export function useRate(base: string, quote: string, on: string) {
  return useQuery({
    queryKey: ['rates', 'pair', base, quote, on],
    queryFn: () => getRate(base, quote, on),
    enabled: base !== '' && quote !== '' && base !== quote,
  })
}
