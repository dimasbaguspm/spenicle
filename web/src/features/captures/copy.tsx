import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { deeplink } from '@/shared/lib/deeplink'
import { tours } from '@/shared/lib/tour'

/**
 * What the capture screens say at the top of a page: the trail, the name, the one sentence that says
 * what the screen is for. A route places this and keeps its own action, because an action is the
 * screen's wiring (a dialog, a mutation); the words are the module's.
 */
export function useCaptureCrumbs() {
  const { t } = useTranslation()

  return [
    { label: t('capture.manage'), to: '/manage' },
    { label: t('capture.captures'), to: '/manage/captures' },
  ]
}

/** The queue: the list plus the way into a new capture. */
export function useCapturesCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.captures,
    items: [{ label: t('capture.manage'), to: '/manage' }, { label: t('capture.captures') }],
    title: t('capture.queue.title'),
    subtitle: t('capture.queue.subtitle'),
    action: (
      <Link {...deeplink.newCapture()} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
        <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
        {t('capture.queue.newCapture')}
      </Link>
    ),
  }
}

/** One capture under review: what the rail answered, or what is left to do with it. */
export function useReviewCopy({
  title,
  extractionError,
  pending,
  status,
}: {
  title: string
  extractionError: string | undefined
  pending: boolean
  status: string
}) {
  const { t } = useTranslation()

  const subtitle =
    extractionError !== undefined && extractionError !== ''
      ? t('capture.review.railFailed', { error: extractionError })
      : pending
        ? t('capture.review.pending')
        : t('capture.review.isStatus', { status })

  return { items: [...useCaptureCrumbs(), { label: title }], title, subtitle }
}

/** A settled capture: there is nothing left to confirm. */
export function useSettledCopy(status: string) {
  const { t } = useTranslation()

  return {
    items: useCaptureCrumbs(),
    title: t('capture.review.settledTitle'),
    subtitle: t('capture.review.settledBody', { status }),
  }
}

/** The review-entry step: the merchant names the page when the rail read one. */
export function useDraftCopy({
  merchant,
  capture,
}: {
  merchant: string | undefined
  /** the capture under review, so the trail passes through it before the entry form */
  capture?: { ref: string; title: string } | undefined
}) {
  const { t } = useTranslation()
  const named = merchant !== undefined && merchant !== ''

  return {
    items: [
      ...useCaptureCrumbs(),
      ...(capture === undefined
        ? []
        : [{ label: capture.title, to: `/manage/captures/${capture.ref}` }]),
      { label: t('capture.draft.crumb') },
    ],
    title: t('capture.draft.title'),
    subtitle: named
      ? t('capture.draft.subtitleWithMerchant', { merchant })
      : t('capture.draft.subtitle'),
  }
}
