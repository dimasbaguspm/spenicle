import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { deeplink } from '@/lib/deeplink'
import { tours } from '@/lib/tour'

/**
 * What the statement screens say at the top: the trail, the name and the one sentence. A route
 * places these and keeps its own action, because the action is the screen's wiring.
 */
export const importCrumbs = [
  { label: 'Manage', to: '/manage' },
  { label: 'Imports', to: '/manage/imports' },
] as const

/** The queue of statements this instance has seen. */
export const importsPage = {
  tour: tours.imports,
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Imports' }] as const,
  title: 'Statements you brought in',
  subtitle: 'Each one is a draft you approve row by row.',
  action: (
    <Link {...deeplink.newImport()} className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
      <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
      New import
    </Link>
  ),
}

/** The upload screen. */
export const newImportCopy = {
  items: importCrumbs,
  title: 'A statement to import',
  subtitle: 'A CSV line per row. The commit on the review page is what posts.',
} as const

/** One statement: the file names the page, and the rows are what it is for. */
export function importJobCopy(filename: string | undefined) {
  return {
    items: importCrumbs,
    title: filename ?? 'Statement',
    subtitle: 'The rows, the clash verdicts, and what the commit did.',
  }
}

/** The failure state: the same trail, a name that says the row could not be read. */
export const importFailureCopy = { items: importCrumbs, title: 'Statement' } as const
