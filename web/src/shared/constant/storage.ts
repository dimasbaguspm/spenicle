/**
 * What this client keeps in the browser. All of them are memory, never authority: the session is an
 * HttpOnly cookie, a draft is a convenience, and a theme and a language are preferences.
 */
export const storageKeys = {
  /** this browser's memory of the last sign-in answer; a `401` clears it */
  signedIn: 'spenicle.signed-in',
  /** the ledger list layout this browser prefers */
  ledgerView: 'spenicle.ledger-view',
  /** the colour palette this browser uses */
  palette: 'spenicle.palette',
  /** the background scene, style and fine-tuning this browser uses */
  atmosphere: 'spenicle.atmosphere',
  /** the typography pair this browser uses */
  font: 'spenicle.font',
  /** the owner's display name for the signed-out greeting, cosmetic only */
  ownerName: 'spenicle.owner-name',
  /** mask balance figures for a glance-safe screen */
  balancesHidden: 'spenicle.balances-hidden',
  /** a pinned language, or nothing at all when the device's own tag decides */
  locale: 'spenicle.locale',
  /** the half-typed entry of this tab, dropped when the tab closes */
  entryDraft: 'spenicle.entry-draft',
  /** this browser's server-side push subscription ref, for a clean unregister */
  pushSubscription: 'spenicle.push-subscription',
  /** currency codes starred on the exchange-rate explorer */
  rateFavorites: 'spenicle.rate-favorites',
} as const
