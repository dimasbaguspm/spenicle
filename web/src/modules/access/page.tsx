/** The access index: one row per credential kind, and the sentence that keeps them apart. */
export const accessPage = {
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Access' }] as const,
  title: 'What may open this ledger',
  subtitle:
    'A session is a device with the cookie. A token is a script with a scope list, and never the password.',
}

/** The sessions screen: what it says at the top, and the trail it hangs under. */
export const sessionsPage = {
  items: [
    { label: 'Manage', to: '/manage' },
    { label: 'Access', to: '/manage/access' },
    { label: 'Sessions' },
  ] as const,
  title: 'Where you are signed in',
  subtitle: 'One row per device. Signing one out leaves the others open.',
}

/** The token screen: the list, and the one call to action it carries. */
export const tokensPage = {
  items: [
    { label: 'Manage', to: '/manage' },
    { label: 'Access', to: '/manage/access' },
    { label: 'Tokens' },
  ] as const,
  title: 'Agent tokens',
  subtitle:
    'A named, scoped credential for a script, a cron or a phone. It answers only the scopes it names, and it can never mint another credential.',
}

/** Minting is a page of its own, because picking scopes is a decision and not a side field. */
export const newTokenPage = {
  items: [
    { label: 'Manage', to: '/manage' },
    { label: 'Access', to: '/manage/access' },
    { label: 'Tokens', to: '/manage/access/token' },
    { label: 'New' },
  ] as const,
  title: 'Mint a token',
  subtitle: 'Pick what it may do. The plaintext is shown once, on the screen after this one.',
}

/** One credential, named: the facts it carries and the journal only it can explain. */
export const tokenDetailPage = (name: string) => ({
  items: [
    { label: 'Manage', to: '/manage' },
    { label: 'Access', to: '/manage/access' },
    { label: 'Tokens', to: '/manage/access/token' },
    { label: name },
  ] as const,
  title: name,
  subtitle: 'What this token may do, and everything it has already done.',
})

/** The same for a device: a session has no name to show, so the screen is the label. */
export const sessionDetailPage = (device: string) => ({
  items: [
    { label: 'Manage', to: '/manage' },
    { label: 'Access', to: '/manage/access' },
    { label: 'Sessions', to: '/manage/access/session' },
    { label: device },
  ] as const,
  title: device,
  subtitle: 'The device behind the cookie, and every change written from it.',
})
