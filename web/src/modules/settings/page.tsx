import { tours } from '@/lib/tour'

/** What every settings screen says at the top: the trail, the name and the one sentence. */
export const settingsCrumbs = [{ label: 'Settings', to: '/settings' }] as const

const child = (label: string) => [...settingsCrumbs, { label }]

export const settingsPage = {
  tour: tours.settings,
  items: [{ label: 'Settings' }] as const,
  title: 'The instance itself',
  subtitle: 'What the ledger is kept in, and the credentials that open it.',
} as const

export const activityCopy = {
  items: child('Activity'),
  title: 'Every change, in order',
  subtitle: 'One journal for the instance, each line a link to the row it changed.',
} as const

export const appearanceCopy = {
  items: child('Appearance'),
  title: 'Light or dark',
  subtitle: 'The theme this browser uses.',
} as const

export const intakeCopy = {
  items: child('Mailbox'),
  title: 'What the mail turns into',
  subtitle: 'The Google grant, what intake polls, and the mail it has seen.',
} as const

export const passwordCopy = {
  items: child('Password'),
  title: 'The root credential',
  subtitle: 'Rotating it signs every device out and leaves the API tokens working.',
} as const

export const tokensCopy = {
  items: child('Tokens'),
  title: 'Credentials for scripts',
  subtitle: 'Named, scoped and revocable: a token never reaches the root routes.',
} as const
