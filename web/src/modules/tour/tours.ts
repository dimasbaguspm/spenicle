/**
 * What each screen is for, in the words a reader needs the first time. Keyed by a screen id so a
 * route passes `tour={tours.ledger}` and the copy lives here, once. The browser remembers which ones
 * it has seen (`lib/tour.ts`), so a tour opens itself on the first visit and never again.
 */
type Tour = {
  id: string
  points: readonly string[]
}

const tour = (id: string, points: readonly string[]): Tour => ({ id, points })

export const tours = {
  dashboard: tour('dashboard', [
    'One window of time: the money that came in, the money that left, and what is left.',
    'Tiles link to the rows behind them, so a number is never the end of the story.',
    'The ticker underneath is the last few entries you wrote.',
  ]),
  ledger: tour('ledger', [
    'Every entry, newest day first. An entry is two or more postings that sum to zero.',
    'The rail narrows by day, category, payee, words or a reference; the URL keeps the filter.',
    'Rows with a tick have been matched against a statement; a reversal pair counts on neither side.',
  ]),
  entry: tour('entry', [
    'One entry, whole: the postings on both sides, the merchant, the day and the words.',
    'Reverse writes the mirror and keeps both rows; Edit changes the entry itself.',
    'The timeline underneath is the journal for this row, newest first.',
  ]),
  accounts: tour('accounts', [
    'A chart of accounts: assets and liabilities are where money sits, expenses and income are what it was for.',
    'Every balance is derived from the postings, so nothing here can drift from the ledger.',
    'Archive closes an account to new money and keeps everything it already holds.',
  ]),
  categories: tour('categories', [
    'A category is an account with a purpose: expense or income, and nothing else.',
    'A category can sit under a parent, and the parent can be summed in analytics.',
    'Archive retires a category without touching the entries filed under it.',
  ]),
  payees: tour('payees', [
    'A payee is who the money went to, and it can carry a default account and category.',
    'Picking a payee on an entry fills those defaults in, and both stay editable.',
    'Merge folds a duplicate name into one, and entries keep the name they were written with.',
  ]),
  analytics: tour('analytics', [
    'Where the money went, by month, by category and by payee, over the window you pick.',
    'Every chart is drawn from the same entries; a saved chart keeps its question, not its answer.',
    'Clicking a slice or a bar opens the rows behind it.',
  ]),
  recurring: tour('recurring', [
    'A recurring rule is a plan, not a posting: the worker queues a capture and you approve it.',
    'A plan can run forever or for a count, and can pay a total split across its occurrences.',
    'Pausing a rule stops the queue without deleting the plan.',
  ]),
  rules: tour('rules', [
    'A rule suggests a category from a payee, the words or an amount.',
    'Order matters: an exact match beats a contains match, and the longer pattern wins a tie.',
    'A rule never posts anything; the Playground shows what it would suggest.',
  ]),
  captures: tour('captures', [
    'The intake queue: a photo, a sentence or a forwarded mail, waiting for a decision.',
    'Approving writes the entry; matching links it to one that already exists.',
    'Nothing is deleted: settled captures stay readable with their status.',
  ]),
  imports: tour('imports', [
    'A statement is uploaded as a draft, not as entries: you review every row first.',
    'Each row says what it clashes with, and only the rows you accept are posted.',
    'A committed draft is kept forever, with the file hash and its event log.',
  ]),
  exports: tour('exports', [
    'An export is a job: the worker renders it and the file waits for you.',
    'One JSON document, or a zip of CSV sheets with a summary and a manifest.',
    'A replayed idempotency key returns the same job instead of a second one.',
  ]),
  rates: tour('rates', [
    'The sheet is read in your base currency, crossed through the euro legs.',
    'A day with no sheet is not a day with a rate of one: the ledger refuses the posting.',
    'A foreign entry keeps the rate it was posted with, forever.',
  ]),
  settings: tour('settings', [
    'The instance itself: what it is kept in, who can open it, and what it does on its own.',
    'The journal under Activity is the whole instance, each line a link to the row it changed.',
    'A token is a named credential with scopes; it can be revoked and never minted by another token.',
  ]),
} as const
