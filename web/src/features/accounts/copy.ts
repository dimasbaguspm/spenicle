import { useTranslation } from 'react-i18next'

import { tours } from '@/shared/lib/tour'

/**
 * What the account and category screens say at the top. The two indexes are the same screen with
 * different words, so the words live here, in one place per scope, and the route passes only its
 * scope.
 */
type Scope = 'account' | 'category'

function listLabel(
  t: (key: 'account.accounts' | 'account.categories') => string,
  scope: Scope,
): string {
  return t(scope === 'category' ? 'account.categories' : 'account.accounts')
}

function listPath(scope: Scope): '/manage/accounts' | '/manage/categories' {
  return scope === 'category' ? '/manage/categories' : '/manage/accounts'
}

/** The trail back from a row: Manage, then the list it belongs to. */
function crumbsOf(
  t: (key: 'manage.crumb' | 'account.accounts' | 'account.categories') => string,
  scope: Scope,
) {
  return [
    { label: t('manage.crumb'), to: '/manage' },
    { label: listLabel(t, scope), to: listPath(scope) },
  ]
}

/** The two indexes are one screen: the scope decides the words, the trail and the tour. */
export function useAccountListCopy(scope: Scope) {
  const { t } = useTranslation()
  const isCategory = scope === 'category'

  return {
    tour: isCategory ? tours.categories : tours.accounts,
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: listLabel(t, scope) }],
    title: t(isCategory ? 'account.list.categoriesTitle' : 'account.list.accountsTitle'),
    subtitle: t(isCategory ? 'account.list.categoriesSubtitle' : 'account.list.accountsSubtitle'),
    emptyLabel: t(isCategory ? 'account.list.categoriesEmpty' : 'account.list.accountsEmpty'),
    newLabel: t(isCategory ? 'account.list.newCategory' : 'account.list.newAccount'),
    otherLabel: t(isCategory ? 'account.list.categoriesOther' : 'account.list.accountsOther'),
  }
}

/** One account: the name it carries becomes the page's name. */
export function useAccountDetailCopy(scope: Scope, name: string) {
  const { t } = useTranslation()
  const isCategory = scope === 'category'

  return {
    tour: isCategory ? tours.categories : tours.accounts,
    items: [...crumbsOf(t, scope), { label: name }],
    title: name,
    subtitle: t(isCategory ? 'account.detail.categorySubtitle' : 'account.detail.accountSubtitle'),
  }
}

/** Adding a row to either list: the scope decides the words and the trail. */
export function useNewAccountCopy(scope: Scope) {
  const { t } = useTranslation()
  const isCategory = scope === 'category'

  return {
    items: [...crumbsOf(t, scope), { label: t('account.new') }],
    title: t(isCategory ? 'account.create.categoryTitle' : 'account.create.accountTitle'),
    subtitle: t(isCategory ? 'account.create.categorySubtitle' : 'account.create.accountSubtitle'),
    submitLabel: t(isCategory ? 'account.list.createCategory' : 'account.list.createAccount'),
  }
}

/** Renaming is the only thing this screen does, so it says so. */
export function useAccountEditCopy(scope: Scope, name: string, ref: string) {
  const { t } = useTranslation()
  const base = listPath(scope)

  return {
    items: [
      ...crumbsOf(t, scope),
      { label: name, to: `${base}/${ref}` },
      { label: t('account.edit') },
    ],
    title: t('account.rename.title'),
    subtitle: t('account.rename.subtitle'),
  }
}
