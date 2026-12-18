import { describe, expect, it } from 'vitest'

import { greetingKey, greetingPeriod } from './greeting'

const at = (hour: number) => new Date(Date.UTC(2026, 11, 19, hour, 0, 0))

describe('login greeting', () => {
  it.each([
    { hour: 5, period: 'morning' },
    { hour: 11, period: 'morning' },
    { hour: 12, period: 'afternoon' },
    { hour: 16, period: 'afternoon' },
    { hour: 17, period: 'evening' },
    { hour: 21, period: 'evening' },
    { hour: 22, period: 'late' },
    { hour: 4, period: 'late' },
  ] as const)('hour $hour is $period', ({ hour, period }) => {
    expect(greetingPeriod(at(hour), 'UTC')).toBe(period)
  })

  it('uses the instance timezone', () => {
    expect(greetingPeriod(at(1), 'Asia/Jakarta')).toBe('morning')
  })

  it('names the key when a name is remembered', () => {
    expect(greetingKey('morning', false)).toBe('auth.signIn.greeting.morning')
    expect(greetingKey('morning', true)).toBe('auth.signIn.greeting.morningNamed')
  })
})
