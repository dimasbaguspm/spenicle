/**
 * The three things this client keeps in the browser. All of them are memory, never authority: the
 * session is an HttpOnly cookie, a draft is a convenience, and a theme is a preference.
 */
export const storageKeys = {
  /** this browser's memory of the last sign-in answer; a `401` clears it */
  signedIn: 'spenicle.signed-in',
  /** a pinned theme, or nothing at all when the client's own preference decides */
  theme: 'spenicle.theme',
  /** the half-typed entry of this tab, dropped when the tab closes */
  entryDraft: 'spenicle.entry-draft',
} as const
