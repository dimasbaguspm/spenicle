import { describe, expect, it } from 'vitest'

import { activityMatches, groupActivityRows, type ActivityRow } from './activity'

const row = (over: Partial<ActivityRow> = {}): ActivityRow => ({
  ref: 'a'.repeat(32),
  when: '2026-12-01 09:41',
  day: '2026-12-01',
  time: '09:41',
  actor: 'you',
  actorKind: 'user',
  action: 'reverse',
  rawAction: 'reverse',
  entity: 'entry',
  rawKind: 'ledger_entry',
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

  it('groups newest-first rows by day, kind or actor and labels each section', () => {
    const rows = [
      row({ ref: '1', day: '2026-12-02', entity: 'entry', actor: 'you' }),
      row({ ref: '2', day: '2026-12-02', entity: 'account', actor: 'you' }),
      row({ ref: '3', day: '2026-12-01', entity: 'entry', actor: 'app' }),
    ]

    expect(
      groupActivityRows(rows, 'day', ({ key }) => key).map((section) => [
        section.key,
        section.rows.length,
      ]),
    ).toEqual([
      ['2026-12-02', 2],
      ['2026-12-01', 1],
    ])
    expect(
      groupActivityRows(rows, 'kind', ({ key }) => key).map((section) => [
        section.key,
        section.rows.length,
      ]),
    ).toEqual([
      ['entry', 2],
      ['account', 1],
    ])
    expect(
      groupActivityRows(rows, 'actor', ({ key }) => key).map((section) => [
        section.key,
        section.rows.length,
      ]),
    ).toEqual([
      ['you', 2],
      ['app', 1],
    ])
  })
})
