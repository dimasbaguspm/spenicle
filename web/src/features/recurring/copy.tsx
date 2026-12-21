import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { deeplink } from '@/shared/lib/deeplink'
import { tours } from '@/shared/lib/tour'

/** The trail every recurring screen carries. */
function useRecurringCrumbs() {
  const { t } = useTranslation()

  return [
    { label: t('manage.crumb'), to: '/manage' },
    { label: t('recurring.crumb'), to: '/manage/recurring' },
  ]
}

export function useRecurringListCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.recurring,
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('recurring.crumb') }],
    title: t('recurring.list.title'),
    subtitle: t('recurring.list.subtitle'),
    action: (
      <Link {...deeplink.newRecurring()} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
        <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
        {t('recurring.list.newLabel')}
      </Link>
    ),
  }
}

export function useNewRecurringCopy() {
  const { t } = useTranslation()

  return {
    items: [...useRecurringCrumbs(), { label: t('recurring.new') }],
    title: t('recurring.create.title'),
    subtitle: t('recurring.create.subtitle'),
  }
}

export function useEditRecurringCopy(title: string, ref: string) {
  const { t } = useTranslation()

  return {
    items: [
      ...useRecurringCrumbs(),
      { label: title, to: `/manage/recurring/${ref}` },
      { label: t('recurring.edit') },
    ],
    title: t('recurring.update.title'),
  }
}

/** One rule: its payee names the page when the rule has one. */
export function useRecurringDetailCopy(title: string) {
  const { t } = useTranslation()

  return {
    items: [...useRecurringCrumbs(), { label: title }],
    title,
    subtitle: t('recurring.detail.subtitle'),
  }
}
