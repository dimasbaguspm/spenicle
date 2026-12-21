import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { deeplink } from '@/shared/lib/deeplink'
import { tours } from '@/shared/lib/tour'

/** The trail every statement screen carries. */
function useImportCrumbs() {
  const { t } = useTranslation()

  return [
    { label: t('manage.crumb'), to: '/manage' },
    { label: t('import.crumb'), to: '/manage/imports' },
  ]
}

/** The queue of statements this instance has seen. */
export function useImportsCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.imports,
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('import.crumb') }],
    title: t('import.list.title'),
    subtitle: t('import.list.subtitle'),
    action: (
      <Link {...deeplink.newImport()} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
        <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
        {t('import.list.newLabel')}
      </Link>
    ),
  }
}

/** The upload screen. */
export function useNewImportCopy() {
  const { t } = useTranslation()

  return {
    items: [...useImportCrumbs(), { label: t('import.list.newLabel') }],
    title: t('import.create.title'),
    subtitle: t('import.create.subtitle'),
  }
}

/** One statement: the file names the page, and the rows are what it is for. */
export function useImportJobCopy(filename: string | undefined) {
  const { t } = useTranslation()
  const title = filename ?? t('import.detail.title')

  return {
    items: [...useImportCrumbs(), { label: title }],
    title,
    subtitle: t('import.detail.subtitle'),
  }
}

/** The failure state: the same trail, a name that says the row could not be read. */
export function useImportFailureCopy() {
  const { t } = useTranslation()
  const title = t('import.detail.title')

  return { items: [...useImportCrumbs(), { label: title }], title }
}
