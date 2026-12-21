import { useTranslation } from 'react-i18next'

import { tours } from '@/shared/lib/tour'

/** The trail every rule screen carries. */
function useRuleCrumbs() {
  const { t } = useTranslation()

  return [
    { label: t('manage.crumb'), to: '/manage' },
    { label: t('rule.crumb'), to: '/manage/rules' },
  ]
}

/** The queue's action is the playground plus the new-rule link, so the route keeps it. */
export function useRulesCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.rules,
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('rule.crumb') }],
    title: t('rule.list.title'),
    subtitle: t('rule.list.subtitle'),
  }
}

export function useNewRuleCopy() {
  const { t } = useTranslation()

  return {
    items: [...useRuleCrumbs(), { label: t('rule.new') }],
    title: t('rule.create.title'),
    subtitle: t('rule.create.subtitle'),
  }
}

export function useEditRuleCopy(pattern: string, ref: string) {
  const { t } = useTranslation()

  return {
    items: [
      ...useRuleCrumbs(),
      { label: pattern, to: `/manage/rules/${ref}` },
      { label: t('rule.edit') },
    ],
    title: t('rule.update.title'),
  }
}

/** One rule: the pattern names the page. */
export function useRuleDetailCopy(pattern: string) {
  const { t } = useTranslation()

  return {
    items: [...useRuleCrumbs(), { label: pattern }],
    title: pattern,
    subtitle: t('rule.detail.subtitle'),
  }
}
