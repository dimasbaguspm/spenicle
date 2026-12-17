import { describe, expect, it } from 'vitest'

import { landing, openPaths } from './guard'

/** One row per request the guard judges: where it goes, and when it is allowed to render. */
const cases: {
  pathname: string
  signedIn: boolean
  setupCompleted: boolean
  want: string | undefined
}[] = [
  { pathname: '/', signedIn: false, setupCompleted: true, want: undefined },
  { pathname: '/', signedIn: false, setupCompleted: false, want: '/setup' },
  { pathname: '/setup', signedIn: false, setupCompleted: true, want: '/' },
  { pathname: '/setup', signedIn: false, setupCompleted: false, want: undefined },
  { pathname: '/setup', signedIn: true, setupCompleted: true, want: '/dashboard' },
  { pathname: '/setup', signedIn: true, setupCompleted: false, want: undefined },
  { pathname: '/', signedIn: true, setupCompleted: true, want: '/dashboard' },
  { pathname: '/', signedIn: true, setupCompleted: false, want: '/setup' },
  { pathname: '/ledger', signedIn: false, setupCompleted: true, want: '/' },
  { pathname: '/ledger', signedIn: false, setupCompleted: false, want: '/setup' },
  { pathname: '/ledger', signedIn: true, setupCompleted: true, want: undefined },
]

describe('landing', () => {
  it('lands every request where the door says, and renders the rest', () => {
    // one map, so a failure names the request it is about instead of the row of a loop
    const label = (tc: (typeof cases)[number]) =>
      `${tc.pathname} ${tc.signedIn ? 'session' : 'stranger'} ${tc.setupCompleted ? 'claimed' : 'fresh'}`
    const got = Object.fromEntries(cases.map((tc) => [label(tc), landing(tc)]))
    const want = Object.fromEntries(cases.map((tc) => [label(tc), tc.want]))

    expect(got).toEqual(want)
  })

  it('lets a browser with no credential read the sign-in screen and the wizard', () => {
    expect([...openPaths]).toEqual(['/', '/setup'])
  })
})
