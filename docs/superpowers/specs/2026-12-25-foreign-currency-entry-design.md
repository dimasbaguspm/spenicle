# Foreign-currency entry forms — design

**Goal.** Let an entry keep the receipt's own currency and let the ledger convert it to the
base currency, instead of the draft review leaving a foreign amount blank.

## Intent

The ledger already accepts a foreign `currency` with posting-level `fx_rate`, resolves a
missing rate from stored ECB rates on the entry day (nearest earlier business day, crossing
through EUR), and records `fx_rate` / `fx_source` on every posting. The web forms were the
gap: every amount was parsed and displayed at the base currency's minor units, the form
always posted the base currency, and draft prefill deliberately skipped a foreign total.
This change exposes one currency field across both entry and recurring forms, keeps draft
currency and amount intact, and formats each native amount at its own currency's scale.

## Non-goals

- No manual `fx_rate` input field; the backend resolves the rate.
- No API or database change. Entry create/approve/patch and recurring create/patch already
  carry what is needed; recurring edit cannot change currency because the PATCH body has no
  currency field.
- No cross-currency conversion in analytics or base-balance summaries; those stay in base
  currency by definition.

## Approaches

1. Convert a foreign draft total to base currency in the review form before approval (the
   smallest shift, but the saved entry loses the original currency and rate evidence).
2. Keep the receipt currency through the form and let the ledger resolve and store the
   conversion (chosen: existing backend already does this and preserves FX facts).

## Design

### Entry forms (new, draft review, edit) — shared `ManualFields`

- `EntryFormValues` gains `currency`; `emptyEntryForm` takes the default base currency.
- New entry defaults to the base currency; the currency select is editable, offered from
  `GET /api/meta` currencies with localized labels, and sits immediately above the category
  / amount lines in both expense/income and transfer layouts.
- All line amounts, line totals, split previews and the read-total hint parse and format at
  the selected currency's minor units. Submit sends that selected `currency` plus postings
  built at its units.
- Draft review: `draftPrefill` returns the draft currency when it is in the supported
  currency list, and applies `totalMinor` at that currency's units. A draft with an empty
  currency keeps the current base-currency behavior; a currency absent from the meta list
  falls back to base and leaves the amount blank. The read-total caption is shown in the
  draft's own currency as well.
- Entry edit: currency is shown read-only (the API cannot change an entry's currency in
  place). `editDraft` and the edit page scale from `entry.currency`; a locked/non-editable
  entry still displays its currency. Submit keeps postings at the entry currency's units.

### Recurring forms — `RecurringFields`

- Create: currency selectable and defaulted to base currency, placed in the cost section;
  amount, total and split previews use its scale; `recurringBody` sends the selected
  currency.
- Edit: currency is read-only from the rule and amounts/previews use the rule's currency
  units; `recurringPatch` continues to omit currency.
- Recurring row/detail formatting uses the rule's own currency units; the code is shown
  beside non-base amounts.

### Display consistency

- Entry register, detail, postings and row models format native posting amounts at the
  entry currency's units and base figures at the base currency's units. The currency code
  appears where a native amount is shown out of context.
- No cached or derived balance change: all summaries remain derived from base postings.

### Mobile and desktop

- Currency is an existing full-width select primitive on phones, placed in the same order
  as desktop; on wider screens it shares the cost grid without extra columns. Touch targets
  match existing form controls. No new primitive component is introduced.

### Failure modes

- Draft currency unknown to the supported currency list → base currency and blank amount.
- Backend cannot resolve a rate → existing API error path renders `invalid_rate`; nothing is
  submitted as converted.
- Old locally persisted entry draft without `currency` → default base currency.

## Verification

- Pure vitest coverage for draft prefill (same, foreign, unsupported), entry form defaults
  and posting units, edit draft units/locked currency, recurring body/values/patch, and
  entry/recurring row formatting.
- `make web-check`, `make lint`, `make test`, `make uat`.
- Update `AGENTS.md`, product-deck feature pages for ledger/capture/recurring, and the
  endpoint notes that describe the form flows in the same commit.
