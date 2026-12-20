import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { deeplink } from '@/shared/lib/deeplink'
import { tours } from '@/shared/lib/tour'

/** The trail every payee screen carries. */
function usePayeeCrumbs() {
  const { t } = useTranslation()

  return [
    { label: t('manage.crumb'), to: '/manage' },
    { label: t('payee.crumb'), to: '/manage/payees' },
  ]
}

/** The list: every name, and the way into a new one. */
export function usePayeesCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.payees,
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('payee.crumb') }],
    title: t('payee.list.title'),
    subtitle: t('payee.list.subtitle'),
    action: (
      <Link {...deeplink.newPayee()} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
        <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
        {t('payee.list.newPayee')}
      </Link>
    ),
  }
}

/** One payee: the name it carries becomes the page's name. */
export function usePayeeDetailCopy(name: string) {
  const { t } = useTranslation()

  return {
    tour: tours.payees,
    items: [...usePayeeCrumbs(), { label: name }],
    title: name,
    subtitle: t('payee.detail.subtitle'),
  }
}

export function useNewPayeeCopy() {
  const { t } = useTranslation()

  return {
    items: [...usePayeeCrumbs(), { label: t('payee.new') }],
    title: t('payee.create.title'),
    subtitle: t('payee.create.subtitle'),
  }
}

/** Editing keeps the way back to the row it is editing. */
export function usePayeeEditCopy(name: string, ref: string) {
  const { t } = useTranslation()

  return {
    items: [
      ...usePayeeCrumbs(),
      { label: name, to: `/manage/payees/${ref}` },
      { label: t('payee.edit') },
    ],
    title: t('payee.update.title'),
    subtitle: t('payee.update.subtitle'),
  }
}
