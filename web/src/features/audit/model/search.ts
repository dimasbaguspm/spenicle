export const activityKinds = [
  'ledger_entry',
  'account',
  'payee',
  'categorization_rule',
  'budget',
  'recurring_rule',
  'capture',
  'api_token',
  'setting',
  'system',
] as const

export const activityActions = [
  'create',
  'update',
  'reverse',
  'approve',
  'reject',
  'revoke',
  'reconcile',
  'unreconcile',
  'start',
] as const

export const activityActors = ['user', 'worker'] as const
export const activityGroups = ['day', 'kind', 'actor'] as const
export const activityViews = ['timeline', 'table'] as const

export type ActivityGroup = (typeof activityGroups)[number]
export type ActivityView = (typeof activityViews)[number]

export type ActivitySearch = {
  q?: string | undefined
  kind?: (typeof activityKinds)[number] | undefined
  action?: (typeof activityActions)[number] | undefined
  actor?: (typeof activityActors)[number] | undefined
  from?: string | undefined
  to?: string | undefined
  group?: ActivityGroup | undefined
  view?: ActivityView | undefined
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

const day = (value: unknown): string | undefined => {
  const raw = text(value)

  if (raw === undefined || !dayPattern.test(raw)) {
    return undefined
  }

  const parsed = new Date(`${raw}T00:00:00Z`)

  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw
    ? undefined
    : raw
}

/** URL is untrusted text: keep only the activity filters, grouping and view the screen knows. */
export function activitySearch(raw: Record<string, unknown>): ActivitySearch {
  const kind = activityKinds.find((value) => value === raw.kind)
  const action = activityActions.find((value) => value === raw.action)
  const actor = activityActors.find((value) => value === raw.actor)
  const group = activityGroups.find((value) => value === raw.group)
  const view = activityViews.find((value) => value === raw.view)
  const q = text(raw.q)
  const from = day(raw.from)
  const to = day(raw.to)

  return {
    ...(q === undefined ? {} : { q }),
    ...(kind === undefined ? {} : { kind }),
    ...(action === undefined ? {} : { action }),
    ...(actor === undefined ? {} : { actor }),
    ...(from === undefined ? {} : { from }),
    ...(to === undefined ? {} : { to }),
    ...(group === undefined ? {} : { group }),
    ...(view === undefined ? {} : { view }),
  }
}

export function activityFilterCount(search: ActivitySearch): number {
  return [
    (search.q ?? '') !== '',
    search.kind !== undefined,
    search.action !== undefined,
    search.actor !== undefined,
    search.from !== undefined || search.to !== undefined,
  ].filter(Boolean).length
}

/** Drop the drawer params and the empty filters so applying closes the sheet and the URL stays short. */
export function activityDraft(values: ActivitySearch): ActivitySearch {
  return activitySearch(values as Record<string, unknown>)
}

export function activityQuery(search: ActivitySearch): {
  limit: number
  entity_kind?: string
  action?: string
  actor_kind?: string
  from?: string
  to?: string
} {
  return {
    limit: 100,
    ...(search.kind === undefined ? {} : { entity_kind: search.kind }),
    ...(search.action === undefined ? {} : { action: search.action }),
    ...(search.actor === undefined ? {} : { actor_kind: search.actor }),
    ...(search.from === undefined ? {} : { from: search.from }),
    ...(search.to === undefined ? {} : { to: search.to }),
  }
}
