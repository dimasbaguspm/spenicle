import { api } from './client'
import { apiError } from './error'
import type { RateSheet } from './types'

/**
 * One day's stored sheet: every pair the ECB published that day, or the nearest earlier day that
 * has one. The days a sheet exists for arrive with it, so the filter offers them instead of
 * asking a reader to guess one.
 */
export async function getRateSheet(on: string): Promise<RateSheet> {
  const { data, error, response } = await api.GET('/api/rates/sheet', {
    params: { query: on === '' ? {} : { on } },
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as RateSheet
}
