import { tours } from '@/lib/tour'

/**
 * What the account and category screens say at the top. The two indexes are the same screen with
 * different words, so the words live here, in one place per scope, and the route passes only its
 * scope.
 */
export const accountCrumbs = [{ label: 'Manage', to: '/manage' }, { label: 'Accounts' }] as const

export const categoryCrumbs = [{ label: 'Manage', to: '/manage' }, { label: 'Categories' }] as const

export const accountsPage = {
  tour: tours.accounts,
  items: accountCrumbs,
  title: 'Money you hold',
  subtitle: 'Assets, liabilities and equity, with the balance the postings leave.',
  emptyLabel: 'No accounts yet: an entry needs one to be paid from.',
  newLabel: 'New account',
  otherLabel: 'Categories are on their own screen.',
} as const

export const categoriesPage = {
  tour: tours.categories,
  items: categoryCrumbs,
  title: 'What money was for',
  subtitle: 'Expense and income categories, and what each one took.',
  emptyLabel: 'No categories yet: nothing can be filed without one.',
  newLabel: 'New category',
  otherLabel: 'Accounts hold the money itself.',
} as const

/** One account: the name it carries becomes the page's name. */
export function accountDetailCopy(name: string) {
  return {
    tour: tours.accounts,
    items: accountCrumbs,
    title: name,
    subtitle: 'Movements, and the balance the postings leave.',
  } as const
}

/** One category: what it took, entry by entry. */
export function categoryDetailCopy(name: string) {
  return {
    tour: tours.categories,
    items: categoryCrumbs,
    title: name,
    subtitle: 'What this category took, entry by entry.',
  } as const
}

/** Adding a row to either list: the scope decides the words and the trail. */
export function newAccountCopy(kind: 'account' | 'category') {
  const list = kind === 'category' ? categoriesPage : accountsPage

  return {
    items: [...list.items, { label: 'New' }],
    title: kind === 'category' ? 'A category to add' : 'An account to add',
    subtitle:
      kind === 'category'
        ? 'A name, a kind, and the parent it rolls up into.'
        : 'A name, a kind, and where it sits in the tree.',
  }
}

/** Renaming is the only thing this screen does, so it says so. */
export function accountEditCopy(name: string, ref: string, kind: 'account' | 'category') {
  const list = kind === 'category' ? categoriesPage : accountsPage
  const base = kind === 'category' ? '/manage/categories' : '/manage/accounts'

  return {
    items: [...list.items, { label: name, to: `${base}/${ref}` }, { label: 'Edit' }],
    title: 'Rename this row',
    subtitle: 'The kind and the opening balance are history; only the name moves.',
  }
}
