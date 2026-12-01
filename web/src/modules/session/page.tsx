/** The sessions screen: what it says at the top, and the trail it hangs under. */
export const sessionsPage = {
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Sessions' }] as const,
  title: 'Where you are signed in',
  subtitle: 'One row per device. Signing one out leaves the others open.',
}
