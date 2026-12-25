import { describe, expect, it } from 'vitest'

import {
  analyticsSearch,
  captureSearch,
  entrySearch,
  messageSearch,
  newEntrySearch,
  recurringPrefillSearch,
  welcomeSearch,
} from './search'

const ref = '0123456789abcdef0123456789abcdef'

describe('route drawer search', () => {
  it('keeps valid drawer params beside every filter search', () => {
    expect(
      entrySearch({
        q: 'coffee',
        drawer: 'entry-filters',
        drawerId: `account-${ref}`,
      }),
    ).toStrictEqual({
      from: undefined,
      to: undefined,
      account: undefined,
      category: undefined,
      payee: undefined,
      q: 'coffee',
      reversed: undefined,
      reconciled: undefined,
      refs: undefined,
      drawer: 'entry-filters',
      drawerId: `account-${ref}`,
    })

    expect(
      analyticsSearch({ range: '6m', drawer: 'analytics-filters', drawerId: 'analytics' }),
    ).toMatchObject({
      range: '6m',
      drawer: 'analytics-filters',
      drawerId: 'analytics',
    })

    expect(
      captureSearch({ view: 'all', drawer: 'entry-filters', drawerId: 'ledger' }),
    ).toMatchObject({
      view: 'all',
      drawer: 'entry-filters',
      drawerId: 'ledger',
    })

    expect(
      messageSearch({ status: 'captured', drawer: 'entry-filters', drawerId: 'ledger' }),
    ).toMatchObject({
      status: 'captured',
      drawer: 'entry-filters',
      drawerId: 'ledger',
    })
  })

  it('drops an invalid drawer pair without losing the route filters', () => {
    expect(
      entrySearch({ q: 'coffee', drawer: 'entry-filters', drawerId: 'ledger-bad' }),
    ).toMatchObject({ q: 'coffee' })
    expect(
      entrySearch({ q: 'coffee', drawer: 'entry-filters', drawerId: 'ledger-bad' }),
    ).not.toHaveProperty('drawer')
    expect(
      entrySearch({ q: 'coffee', drawer: 'entry-filters', drawerId: 'ledger-bad' }),
    ).not.toHaveProperty('drawerId')
  })

  it('opens capture review on the manual composer only for a valid capture ref', () => {
    expect(newEntrySearch({ mode: 'photo', capture: ref })).toStrictEqual({
      mode: 'manual',
      capture: ref,
    })
    expect(newEntrySearch({ mode: 'photo', capture: 'not-a-ref' })).toStrictEqual({
      mode: 'photo',
    })
    expect(newEntrySearch({})).toStrictEqual({ mode: 'choose' })
  })

  it('keeps the onboarding step in the URL and drops unknown values', () => {
    expect(welcomeSearch({ step: 'capture' })).toStrictEqual({ step: 'capture' })
    expect(welcomeSearch({ step: 'world' })).toStrictEqual({ step: 'world' })
    expect(welcomeSearch({ step: 'start' })).toStrictEqual({ step: 'start' })
    expect(welcomeSearch({ step: 'unknown' })).toStrictEqual({})
    expect(welcomeSearch({})).toStrictEqual({})
  })

  it('carries a recurring prefill currency with the rest', () => {
    expect(
      recurringPrefillSearch({ amount: '10.00', currency: 'USD', payee: 'p'.repeat(32) }),
    ).toStrictEqual({ amount: '10.00', currency: 'USD', payee: 'p'.repeat(32) })
  })
})
