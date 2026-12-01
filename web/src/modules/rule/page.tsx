import { tours } from '@/lib/tour'

/** What the rule screens say at the top: the trail, the name and the one sentence. */
export const ruleCrumbs = [
  { label: 'Manage', to: '/manage' },
  { label: 'Rules', to: '/manage/rules' },
] as const

/** The queue's action is the playground plus the new-rule link, so the route keeps it. */
export const rulesPage = {
  tour: tours.rules,
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Rules' }] as const,
  title: 'What the ledger pre-fills',
  subtitle: 'A pattern, where it looks, and the category it answers with.',
}

export const newRuleCopy = {
  items: [...ruleCrumbs, { label: 'New' }] as const,
  title: 'A rule to teach',
  subtitle: 'It suggests a category; approving still decides.',
} as const

export const editRuleCopy = {
  items: [...ruleCrumbs, { label: 'Edit' }] as const,
  title: 'Edit rule',
} as const

/** One rule: the pattern names the page. */
export function ruleDetailCopy(pattern: string) {
  return {
    items: ruleCrumbs,
    title: pattern,
    subtitle: 'Where it looks, and what it answers with.',
  } as const
}
