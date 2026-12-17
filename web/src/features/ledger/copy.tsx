import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { deeplink } from '@/shared/lib/deeplink'
import { tours } from '@/shared/lib/tour'

/**
 * What the register says at the top of its screen: the trail, the name, one sentence and the one
 * action. A route places this; it never spells a heading of its own.
 */
export function useLedgerCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.ledger,
    items: [{ label: t('nav.register') }],
    title: t('entry.list.title'),
    subtitle: t('entry.list.subtitle'),
    action: (
      <Link
        {...deeplink.newEntry('manual')}
        className={buttonStyles({ tone: 'quiet', size: 'sm' })}
      >
        <Plus className="size-4" aria-hidden="true" strokeWidth={1.75} />
        {t('entry.list.newEntry')}
      </Link>
    ),
  }
}

/** The compose screen: one form, three intakes, no sentence needed. */
export function useNewEntryCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('nav.register'), to: '/ledger' }, { label: t('entry.list.newEntry') }],
    title: t('entry.compose.title'),
  }
}

/** Editing an entry: a save either rewrites the row or corrects it, and the page says which. */
export function useEditEntryCopy(ref: string) {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('nav.register'), to: '/ledger' },
      { label: t('entry.register.entry'), to: `/ledger/${ref}` },
      { label: t('entry.edit.title') },
    ],
    title: t('entry.edit.title'),
    subtitle: t('entry.edit.subtitle'),
  }
}
