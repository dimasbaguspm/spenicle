/**
 * The catalog, in English. It is the shape every other language is checked against: a key that is
 * not here does not exist, and a key that is here but missing from a language is a type error in
 * that language's file (see `shape.ts`) and a failing test (see `catalog.test.ts`).
 *
 * Grouping follows `web/src/modules/`, so a screen's words are found where its logic lives. A key
 * names the thing, never the screen or the position: `entry.postings.count`, not
 * `ledger.detail.line3`. Two screens showing one sentence share a key; a sentence that reads the
 * same in both places but means something different gets its own.
 *
 * A countable message carries `_one` and `_other` — i18next asks `Intl.PluralRules`. A language
 * that does not inflect for number carries `_other` alone.
 *
 * The catalog grows a group per slice of [`docs/plan/i18n.md`](../../../../docs/plan/i18n.md). A
 * screen whose slice has not landed still renders its English literal, which is the fallback this
 * catalog is written in.
 */
export const en = {
  common: {
    home: 'Home',
    close: 'Close',
  },
  nav: {
    sections: 'Sections',
    register: 'Register',
    analytics: 'Analytics',
    manage: 'Manage',
    settings: 'Settings',
    signOut: 'Log out',
  },
  settings: {
    crumb: 'Settings',
    appearance: {
      crumb: 'Appearance',
      title: 'Light or dark',
      subtitle: 'The theme this browser uses.',
      themeGroup: 'Theme',
      light: 'Light',
      dark: 'Dark',
      system: 'Match the client',
      lightCaption: 'Paper and ink.',
      darkCaption: 'Charcoal and lamplight.',
      systemCaption: 'Whichever this device asks for, and it follows when that changes.',
      nowSystem:
        '{{theme}} right now, because this client asks for it. It follows when the client changes its mind.',
      nowPinned: '{{theme}} right now, because you chose it.',
      whereTitle: 'Where the choice lives',
      whereBody:
        'This browser only, never the ledger: a phone and a desk can disagree, and the choice survives a reload without a request.',
      costTitle: 'What it costs',
      costBody:
        'Nothing sent to the instance. The palette is a set of tokens, so every screen, figure and chart repaints without reloading.',
    },
    language: {
      group: 'Language',
      english: 'English',
      indonesian: 'Bahasa Indonesia',
      system: 'Match the device',
      systemCaption: 'Whichever this device asks for, and it follows when that changes.',
      caption:
        'The words on every screen, kept in this browser beside the theme. The ledger itself is stored the same either way.',
      nowSystem: '{{language}} right now, because this device asks for it.',
      nowPinned: '{{language}} right now, because you chose it.',
    },
  },
} as const

export type Catalogue = typeof en
