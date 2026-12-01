import { tours } from '@/lib/tour'

/**
 * What the export screens say at the top: the trail and the sentence. The queue's action is the
 * screen's wiring (a refresh mutation), so it stays in the route.
 */
export const exportCrumbs = [
  { label: 'Manage', to: '/manage' },
  { label: 'Exports', to: '/manage/exports' },
] as const

/** The queue of files this instance has asked for. */
export const exportsPage = {
  tour: tours.exports,
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Exports' }] as const,
  title: 'Files you asked for',
  subtitle: 'The worker renders them, and keeps each one for a month.',
}

/** One job: the format names the page. */
export function exportJobCopy(format: string | undefined) {
  return {
    items: exportCrumbs,
    title: format === undefined ? 'Export' : `${format.toUpperCase()} export`,
    subtitle: 'How far the worker got, and the file when there is one.',
  }
}

/** The new-job screen. */
export const newExportCopy = {
  items: exportCrumbs,
  title: 'A file to render',
  subtitle: 'The worker writes it and keeps it for a month.',
} as const
