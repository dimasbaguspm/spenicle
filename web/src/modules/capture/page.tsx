import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { deeplink } from '@/lib/deeplink'
import { tours } from '@/lib/tour'

/**
 * What the capture screens say at the top of a page: the trail, the name, the one sentence that
 * says what the screen is for. A route places this and keeps its own action, because an action is
 * the screen's wiring (a dialog, a mutation); the words are the module's.
 */
export const captureCrumbs = [
  { label: 'Manage', to: '/manage' },
  { label: 'Captures', to: '/manage/captures' },
] as const

/** The queue: the list plus the way into a new capture. */
export const capturesPage = {
  tour: tours.captures,
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Captures' }] as const,
  title: 'Everything the intake caught',
  subtitle: 'A capture is a file until you say what it was; the settled ones stay.',
  action: (
    <Link {...deeplink.newCapture()} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
      <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
      New capture
    </Link>
  ),
}

/** One capture under review: what the rail answered, or what is left to do with it. */
export function reviewCopy({
  title,
  extractionError,
  pending,
  status,
}: {
  title: string
  extractionError: string | undefined
  pending: boolean
  status: string
}): { items: typeof captureCrumbs; title: string; subtitle: string } {
  const subtitle =
    extractionError !== undefined && extractionError !== ''
      ? `The rail did not answer: ${extractionError}`
      : pending
        ? 'Two ways out: draft the entry the rail read, or reject the capture.'
        : `This capture is ${status}.`

  return { items: captureCrumbs, title, subtitle }
}

/** A settled capture: there is nothing left to confirm. */
export function settledCopy(status: string) {
  return {
    items: captureCrumbs,
    title: 'This capture is settled',
    subtitle: `It is ${status}, so there is nothing left to confirm.`,
  } as const
}

/** The draft screen: the merchant names the page when the rail read one. */
export function draftCopy(merchant: string | undefined) {
  return {
    items: [...captureCrumbs, { label: 'Draft' }] as const,
    title: merchant === undefined || merchant === '' ? 'The draft' : merchant,
    subtitle:
      'Every field the rail could answer is filled. Confirm writes the entry, and approving is the only thing that does.',
  } as const
}
