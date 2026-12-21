import { useTranslation } from 'react-i18next'

function useBudgetCrumbs() {
  const { t } = useTranslation()

  return [
    { label: t('manage.crumb'), to: '/manage' },
    { label: t('budget.crumb'), to: '/manage/budgets' },
  ]
}

export function useBudgetsCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('budget.crumb') }],
    title: t('budget.list.title'),
    subtitle: t('budget.list.subtitle'),
  }
}

export function useNewBudgetCopy() {
  const { t } = useTranslation()

  return {
    items: [...useBudgetCrumbs(), { label: t('budget.new') }],
    title: t('budget.create.title'),
    subtitle: t('budget.create.subtitle'),
  }
}

export function useEditBudgetCopy() {
  const { t } = useTranslation()

  return {
    items: [...useBudgetCrumbs(), { label: t('budget.edit') }],
    title: t('budget.update.title'),
    subtitle: t('budget.update.subtitle'),
  }
}

export function useBudgetDetailCopy(name: string) {
  const { t } = useTranslation()

  return {
    items: useBudgetCrumbs(),
    title: name,
    subtitle: t('budget.detail.subtitle'),
  }
}
