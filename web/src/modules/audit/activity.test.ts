import { describe, expect, it } from 'vitest'

import { activityMatches, type ActivityRow } from './activity'

const row = (over: Partial<ActivityRow> = {}): ActivityRow => ({
  ref: 'a'.repeat(32),
  when: '2026-12-01 09:41',
  actor: 'you',
  action: 'reverse',
  entity: 'entry',
  headline: 'reversed an entry',
  targetRef: 'b'.repeat(32),
  ...over,
})

describe('activityMatches', () => {
  it.each([
    { name: 'an empty search takes everything', query: '   ', want: true },
    { name: 'the sentence on the line', query: 'reversed', want: true },
    { name: 'the actor', query: 'you', want: true },
    { name: 'the entity', query: 'entry', want: true },
    { name: 'a ref pasted whole', query: 'b'.repeat(32), want: true },
    { name: 'a ref pasted in part', query: 'bbbb', want: true },
    { name: 'case does not matter', query: 'REVERSED', want: true },
    { name: 'a word the line never says', query: 'coffee', want: false },
  ])('$name', ({ query, want }) => {
    expect(activityMatches(row(), query)).toBe(want)
  })

  it('does not match a ref the line does not carry', () => {
    expect(activityMatches(row({ targetRef: undefined }), 'b'.repeat(32))).toBe(false)
  })
})
