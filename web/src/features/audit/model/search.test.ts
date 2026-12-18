import { describe, expect, it } from 'vitest'

import { activityDraft, activityFilterCount, activityQuery, activitySearch } from './search'

describe('activity search', () => {
  it.each([
    {
      name: 'keeps known filters and drops unknown drawer params',
      raw: {
        q: 'kopi',
        kind: 'ledger_entry',
        action: 'reverse',
        actor: 'user',
        from: '2026-01-01',
        to: '2026-03-31',
        group: 'kind',
        view: 'table',
        drawer: 'activity-filters',
        drawerId: 'activity',
        nonsense: 'x',
      },
      want: {
        q: 'kopi',
        kind: 'ledger_entry',
        action: 'reverse',
        actor: 'user',
        from: '2026-01-01',
        to: '2026-03-31',
        group: 'kind',
        view: 'table',
      },
    },
    {
      name: 'refuses malformed dates and unknown enums',
      raw: {
        from: '01-01-2026',
        to: '2026-13-40',
        kind: 'nope',
        action: 'zap',
        actor: 'robot',
        group: 'moon',
        view: 'grid',
      },
      want: {},
    },
  ])('$name', ({ raw, want }) => {
    expect(activitySearch(raw)).toEqual(want)
  })

  it('builds server filters without the client search and counts what narrows the view', () => {
    const search = activitySearch({ q: 'kopi', kind: 'payee', from: '2026-01-01' })

    expect(activityQuery(search)).toEqual({
      limit: 100,
      entity_kind: 'payee',
      from: '2026-01-01',
    })
    expect(activityFilterCount(search)).toBe(3)
    expect(activityDraft({ ...search, action: undefined })).toEqual(search)
  })
})
