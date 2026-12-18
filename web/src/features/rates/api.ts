import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { Rate, RateSheet } from '../../shared/api/types'

/**
 * One day's stored sheet: every pair the ECB published that day, or the nearest earlier day that
 * has one. The days a sheet exists for arrive with it, so the filter offers them instead of
 * asking a reader to guess one.
 */
export async function getRateSheet(on: string): Promise<RateSheet> {
  return unwrap<RateSheet>(
    api.GET('/api/rates/sheet', {
      params: { query: on === '' ? {} : { on } },
    }),
  )
}

/** One pair on one day, crossed through EUR if the sheet does not publish the pair directly. */
export async function getRate(base: string, quote: string, on: string): Promise<Rate> {
  return unwrap<Rate>(
    api.GET('/api/rates', {
      params: { query: { base, quote, ...(on === '' ? {} : { on }) } },
    }),
  )
}
