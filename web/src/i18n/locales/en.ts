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
 * `error.*` is one key per API code, and the API's own `message` is never rendered: it is developer
 * prose (`"no payee <ref>"`), so a screen shows the sentence for the code it knows and
 * `error.unknown` for one it does not.
 *
 * The catalog grows a group per slice of [`docs/plan/i18n.md`](../../../../docs/plan/i18n.md). A
 * screen whose slice has not landed still renders its English literal, which is the fallback this
 * catalog is written in.
 *
 * Not translated, on purpose: the slogan in `layouts/footer`, the ISO codes, and the row names in
 * `onboarding/presets.ts` — `BCA`, `GoPay` and `Makan & Minum` are what a person here calls them.
 */
export const en = {
  common: {
    home: 'Home',
    close: 'Close',
    back: 'Back',
    continue: 'Continue',
  },
  theme: {
    group: 'Theme',
    light: 'Light',
    dark: 'Dark',
    system: 'Match the client',
    lightCaption: 'Paper and ink.',
    darkCaption: 'Charcoal and lamplight.',
    systemCaption: 'Whichever this device asks for, and it follows when that changes.',
  },
  nav: {
    sections: 'Sections',
    register: 'Register',
    analytics: 'Analytics',
    manage: 'Manage',
    settings: 'Settings',
    signOut: 'Log out',
  },
  auth: {
    signIn: {
      title: 'Sign in',
      description:
        'One password opens this instance. Signing out ends the session on this device only.',
      currency: 'Currency',
      timezone: 'Timezone',
      password: 'Instance password',
      passwordPlaceholder: 'Instance password',
      unlock: 'Unlock',
      unlocking: 'Unlocking',
      local: 'The ledger is local. Nothing leaves this container.',
      notOpened: 'This ledger has not been opened yet.',
      finishSetup: 'Finish setting it up',
    },
  },
  setup: {
    title: 'Set this ledger up',
    description:
      'Four decisions, then the ledger is yours. Nothing here can be undone later: the currency and the opening balances are locked the moment it opens.',
    progress: '{{index}} of {{total}} · {{step}}',
    steps: {
      you: 'You',
      money: 'The ledger',
      start: 'Starting point',
      review: 'Open it',
    },
    opening: 'Opening',
    open: 'Open the ledger',
    password: {
      tooShort: 'At least {{min}} characters.',
      tooLong: 'At most {{max}} characters.',
      rule: 'Eight characters with upper and lower case, a digit and a symbol.',
      gap: {
        lower: 'a lower case letter',
        upper: 'an upper case letter',
        digit: 'a digit',
        symbol: 'a symbol',
      },
    },
    owner: {
      name: 'What should this ledger be called?',
      namePlaceholder: 'Your name',
      password: 'Your new password',
      passwordPlaceholder: '{{min}} characters or more',
      confirm: 'Once more',
      confirmPlaceholder: 'The same password again',
      differ: 'The two passwords differ.',
      note: 'This replaces the password the boot printed to the container log. Keep it here, in a password manager: there is no reset that does not also cost the sealed receipts.',
    },
    currency: {
      label: 'What is the ledger kept in?',
      placeholder: 'pick a currency',
      note: 'Every balance is reported in this currency and every foreign amount is converted into it at the rate of its own day. It is fixed once the instance opens — pick the one you are paid in, not the one you save in.',
    },
    accounts: {
      intro:
        'What you already have, so the first balance is true. Leave this empty and the ledger starts at zero.',
      none: 'No accounts yet.',
      account: 'Account',
      accountPlaceholder: 'Cash, Card, Bank',
      kind: 'Kind',
      amount: 'Opening ({{currency}})',
      remove: 'Remove {{name}}',
      thisAccount: 'this account',
      add: 'Add an account',
      needsAmount: 'Every account needs an amount. Write 0 if it holds nothing.',
      liability:
        'A liability (a card, a loan) is money you owe: give it the amount outstanding and the ledger opens with the debt already in it.',
      kinds: {
        asset: 'Asset — cash, bank',
        liability: 'Liability — card, loan',
      },
    },
    review: {
      ledger: 'Ledger',
      base: 'Base currency',
      starting: 'Starting accounts',
      none: 'none — the ledger starts at zero',
      note: 'Opening the ledger locks the currency and posts one balanced entry per account. After this, money only moves through entries.',
    },
  },
  welcome: {
    crumb: 'Welcome',
    title: 'Four words, then you are set',
    subtitle:
      'Everything here is a name you can change later: an account is where money sits, a category is what it was for, a payee is who it went to, and an entry is the record that ties them together.',
    account: 'Account',
    accountSays: 'BCA, Cash, GoPay. Where the money sits.',
    category: 'Category',
    categorySays: 'Makan & Minum, Transport. What it was for.',
    payee: 'Payee',
    payeeSays: 'Indomaret, Gojek. Who it went to.',
    entry: 'Entry',
    entrySays: 'Two sides, one amount. What actually happened.',
    added: 'added',
    existed: 'already there',
    failed: 'failed',
    create: 'Create the ticked rows',
    skip: 'Skip for now',
  },
  settings: {
    crumb: 'Settings',
    appearance: {
      crumb: 'Appearance',
      title: 'Light or dark',
      subtitle: 'The theme this browser uses.',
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
  error: {
    unknown: 'Something went wrong. Try it again.',
    internal_error: 'The instance could not finish that. Ask again in a moment.',
    degraded: 'The instance is not fully ready. Ask again in a moment.',
    invalid_password: 'That password does not open this instance.',
    password_change_required: 'This instance still has the password its first boot printed.',
    weak_password:
      'The password has to be eight characters or more, with a letter, a digit and a symbol.',
    setup_required: 'This instance has not been opened yet.',
    setup_conflict: 'This instance was already opened. Sign in with the password you chose.',
    base_currency_locked: 'The base currency is fixed once the ledger is open.',
    empty_setup: 'The setup carries no password.',
    forbidden: 'This needs a wider credential than the one you used.',
    not_found: 'That row is not here any more.',
    gone: 'That was reclaimed and is no longer stored.',
    invalid_request: 'One of those values is not something this instance accepts.',
    invalid_json: 'The request could not be read.',
    unknown_reference: 'Something it names does not exist.',
    invalid_state: 'That row is not in a state that allows this.',
    unsupported_currency: 'That currency is not one this instance prices.',
    unsupported_patch: 'That field cannot be changed here.',
    empty_patch: 'There was nothing to change.',
    invalid_split: 'That split does not add up.',
    duplicate: 'That already exists.',
    archived: 'That row is archived.',
  },
} as const

export type Catalogue = typeof en
