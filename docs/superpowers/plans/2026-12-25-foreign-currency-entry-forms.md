# Foreign-Currency Entry Forms Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep a receipt's or entry's own currency across new, draft-review, edit and recurring forms, and format native amounts at their currency's minor units.

**Architecture:** One optional currency-scale lookup on `MoneyScale` (`unitsOf`) plus a pure `scaleForCurrency(code, scale)` helper. Entry/recurring models gain a `currency` field and use selected-currency units; shared form components render one currency field; ledger/recurring displays format base amounts in base units and native postings in the entry/rule currency. The backend and API stay unchanged.

**Tech Stack:** React 19, react-hook-form, Effect Schema, TanStack Router/Query, Vitest, Tailwind primitives.

**Spec:** `docs/superpowers/specs/2026-12-25-foreign-currency-entry-design.md`

## Global Constraints

- No backend/API/schema change. `POST /api/entries`, `PATCH /api/captures/{ref}` approve and `POST /api/recurring` already accept currency; `PATCH /api/recurring/{ref}` has no currency field.
- Money stays integer minor-unit strings; never floats.
- Use existing `Field`, `SelectField`, `MoneyField`, `SelectInput`, `Text` primitives; no new form component.
- Both `en` and `id` catalogs gain every new key; no feature labels as local English.
- Forms must work on phones (stacked, full-width controls) and desktop (same order, cost grid).
- Update `AGENTS.md` and relevant `docs/product-deck/features/` pages in the same change.

## Review Focus

- Foreign draft with a currency absent from `GET /api/meta` falls back to base currency with a blank amount, never a crash or wrong-unit figure.
- An old locally persisted draft without `currency` defaults to base currency.
- Editing a USD entry parses and submits cents (2 units), not base IDR units; currency is locked.
- Switching currency in the entry form keeps typed figures as major-unit strings while totals/validation use the new scale.
- A foreign recurring rule loads/edits/lists in its own currency units and never sends currency on PATCH.

---

### Task 1: Shared currency scale lookup

**Files:**
- Modify: `web/src/shared/lib/money.ts`
- Modify: `web/src/shared/lib/money.test.ts`
- Modify: `web/src/shared/hooks/use-money.ts`

**Interfaces:**
- Produces `MoneyScale = { currency: string; units: number; unitsOf?: (code: string) => number }`.
- Produces `scaleForCurrency(code: string, scale: MoneyScale): MoneyScale` — resolves `units` via `scale.unitsOf?.(code) ?? scale.units`, keeps `unitsOf`.
- Produces `useMoney()` return with `scale` carrying `unitsOf` from `meta.data.currencies`, plus `currencies: Currency[]`.

- [ ] **Step 1: Write the failing test** in `money.test.ts`

```ts
it('resolves another currency scale through unitsOf', () => {
  const base = { currency: 'IDR', units: 0, unitsOf: (code: string) => (code === 'USD' ? 2 : 0) }
  expect(scaleForCurrency('USD', base)).toMatchObject({ currency: 'USD', units: 2 })
  expect(scaleForCurrency('XYZ', base)).toMatchObject({ currency: 'XYZ', units: 0 })
})
```

- [ ] **Step 2: Run it** — `pnpm --dir web test -- src/shared/lib/money.test.ts` → FAIL (no export).
- [ ] **Step 3: Implement** the type, helper and `useMoney` fields.
- [ ] **Step 4: Re-run** the test → PASS.
- [ ] **Step 5: Commit** `feat(web): resolve currency scale from the currency list`.

### Task 2: Entry/recurring pure models carry currency

**Files:**
- Modify: `web/src/shared/lib/entry-form.ts`, `web/src/shared/lib/entry-form.test.ts`
- Modify: `web/src/features/captures/model/prefill.ts`, `web/src/features/captures/model/draft.test.ts`
- Create: `web/src/features/captures/model/prefill.test.ts`
- Modify: `web/src/features/ledger/model/edit.ts`, `web/src/features/ledger/model/edit.test.ts`
- Modify: `web/src/features/recurring/model/form.ts`, `web/src/features/recurring/model/form.test.ts`
- Modify: `web/src/features/recurring/model/from-entry.ts`
- Modify: `web/src/app/router/search.ts`

**Interfaces:**
- `EntryFormValues` gains `currency: string`; `emptyEntryForm(day?, first?: { type?; accountRef?; categoryRef?; currency? })` sets it from `first.currency ?? ''`.
- `entryFieldOrder`/`transferFieldOrder` include `'currency'` before `'lines'`; `entryResolver` rejects missing/invalid currency with `form.pickCurrency`.
- `draftPrefill(draft, { currency, units, unitsOf?, currencies? })` returns `{ amount?, occurredOn?, note?, currency? }`: empty draft currency → base; supported foreign currency → draft currency + amount at its units; unsupported → no currency/amount.
- `draftDefaults({ read, rawText, refs?, income?, currency })` sets `currency: read.currency ?? currency`.
- `editDraft({ entry, accounts, scale })` returns `scale` as the entry's own scale and `values.currency = entry.currency ?? scale.currency`.
- `recurringForm` gains `currency`; `recurringBody(values, units)` sends `values.currency`; `recurringValues(rule, units)` sets `currency: rule.currency`.
- `RecurringPrefill` gains `currency: string` from `entry.currency`; `recurringPrefill` formats the amount using the entry's own currency scale; `RecurringPrefillSearch` accepts `currency`.

- [ ] **Step 1: Write failing tests** — extend existing tables and add `prefill.test.ts` with these cases: same-currency draft fills amount+currency; USD draft on IDR base fills `currency: 'USD'` and `amount: '10.00'` for `totalMinor: '1000'`; unsupported currency (`XYZ`) returns no currency/amount; empty currency keeps base; `editDraft` on a USD entry formats `1000` as `'10.00'` and returns USD scale; `recurringBody` sends the form's USD and parses `'10.00'` with units 2; `recurringValues` keeps a USD rule's currency.
- [ ] **Step 2: Run tests** — `pnpm --dir web test -- src/shared/lib/entry-form.test.ts src/features/captures/model/prefill.test.ts src/features/captures/model/draft.test.ts src/features/ledger/model/edit.test.ts src/features/recurring/model/form.test.ts` → FAIL.
- [ ] **Step 3: Implement the model changes** (update existing test fixtures to include `currency`).
- [ ] **Step 4: Re-run tests** → PASS.
- [ ] **Step 5: Commit** `feat(web): keep currency through entry and recurring models`.

### Task 3: Entry form UI, draft review, edit wiring, copy

**Files:**
- Modify: `web/src/features/ledger/components/new-entry-fields.tsx`
- Modify: `web/src/features/ledger/components/split-lines.tsx`
- Modify: `web/src/features/ledger/components/manual-entry.tsx`
- Modify: `web/src/features/ledger/components/edit-form.tsx`
- Modify: `web/src/features/ledger/pages/entry-edit.tsx`
- Modify: `web/src/features/captures/pages/capture-entry.tsx`
- Modify: `web/src/features/captures/components/capture-review-details.tsx`
- Modify: `web/src/shared/i18n/locales/en.ts`, `web/src/shared/i18n/locales/id.ts`

**Interfaces:**
- `ManualFields` gains `currencyLocked?: boolean` and `reference?: { totalMinor: string; scale: MoneyScale }`; watches `currency` and resolves `scaleForCurrency(selected, scale)`; renders one currency control in the field order (SelectField when editable, read-only Field display when locked).
- `SplitReference` takes `reference` instead of `totalMinor`/`scale`.
- `ManualEntry` submits `currency: next.currency || base.currency` and `entryPostings(next, scaleForCurrency(next.currency, base).units)`; persisted drafts missing `currency` merge base.
- `CaptureEntryPage` passes meta currency list/unitsOf to `draftPrefill`, passes `reference` built from draft total+currency, calls `draftDefaults(..., currency: base)`, approves with form currency and its units.
- `EntryEditPage` uses `draft.scale` for `entryPostings`; `EntryEditForm` passes `scale` and `currencyLocked` to `ManualFields`; non-editable branch shows the entry currency read-only.
- New copy keys in both catalogs: `form.pickCurrency`, `entry.composeForm.currency`, `entry.composeForm.currencyHint` (`'Converted to {{base}} at the day’s rate.'` style), `entry.composeForm.currencyLocked`.

- [ ] **Step 1: Run the model tests first** — `pnpm --dir web test -- src/features/captures/model/prefill.test.ts src/features/ledger/model/edit.test.ts` → PASS for pure logic before wiring; then run `pnpm --dir web typecheck` after each component edit to catch prop/signature drift.
- [ ] **Step 2: Implement the UI wiring** on mobile (stacked/full-width) and desktop (same order as transfer/expense layouts).
- [ ] **Step 3: Run** `pnpm --dir web typecheck`, `pnpm --dir web lint`, `pnpm --dir web test` → PASS with no new warnings.
- [ ] **Step 4: Commit** `feat(web): add currency to entry and review forms`.

### Task 4: Recurring form currency and display

**Files:**
- Modify: `web/src/features/recurring/components/rule-form.tsx`
- Modify: `web/src/features/recurring/pages/recurring-new.tsx`, `recurring-edit.tsx`, `recurring-detail.tsx`
- Modify: `web/src/features/recurring/model/row.ts`
- Create: `web/src/features/recurring/model/row.test.ts`
- Modify: `web/src/shared/ui/primitives/form/money-field.tsx`
- Modify: `web/src/features/captures/pages/capture-detail.tsx`
- Modify: `web/src/shared/i18n/locales/en.ts`, `web/src/shared/i18n/locales/id.ts`

**Interfaces:**
- `MoneyField` accepts optional `units?: number` (defaults to `useMoneyScale().units`).
- `RecurringFields` takes `scale: MoneyScale` (base scale with `unitsOf`), uses `useMoney().currencies` + `useLocale` labels; watches `currency`; editable select on new, read-only Field when `lockedIdentity`; passes selected units to `MoneyField` and formats split note with selected currency.
- `NewRecurringPage` default currency base; submit resolves `scaleForCurrency(values.currency, money.scale).units` and calls `recurringBody(values, units)`; carried `currency` search param seeds it.
- `EditRecurringPage` resolves `ruleScale = scaleForCurrency(rule.currency, money.scale)` and uses its units for `recurringValues`/`recurringPatch`.
- `recurringRow` and detail total format with the rule's currency scale; `recurringPrefill` returns `currency` and formats at entry currency scale; capture detail's recurring link carries it.
- New copy keys in both catalogs: `recurring.form.currency`, `recurring.form.currencyLocked`.

- [ ] **Step 1: Write failing tests** in `recurring/model/row.test.ts` (USD rule `1000` displays `10.00 USD`, not `1000`) and extend `form.test.ts`; update test fixtures for `currency`.
- [ ] **Step 2: Run** `pnpm --dir web test -- src/features/recurring` → FAIL, then implement, then PASS.
- [ ] **Step 3: Run** `pnpm --dir web typecheck`, `pnpm --dir web lint`, `pnpm --dir web test` → PASS.
- [ ] **Step 4: Commit** `feat(web): add currency to recurring forms and rows`.

### Task 5: Ledger native/base display consistency, docs, verification

**Files:**
- Modify: `web/src/features/ledger/model/row.ts`, `web/src/features/ledger/model/row.test.ts`
- Modify: `web/src/features/ledger/components/postings-panel.tsx`
- Modify: `web/src/features/ledger/components/entry-detail.tsx` (native/base caption if needed)
- Modify: `AGENTS.md`
- Modify: `docs/product-deck/features/02-capture-inbox.md`, `03-ledger.md`, `05-recurring.md`

**Interfaces:**
- `entryRow` and `entryLines` show base-currency figures at the base scale (`base_amount_minor` for amount/lines) so registers, month nets and account running balances share one currency.
- `PostingsPanel` formats each posting's native `amount_minor` with `scaleForCurrency(entry.currency, scale)` and names the entry currency in its header; fx note unchanged.
- Entry detail headline stays base with base code; postings panel is where the original currency/rate is read.

- [ ] **Step 1: Write failing tests** in `row.test.ts` for a USD entry: register `amount`/`baseMinor` stay base; `entryLines` use base amounts; add a pure posting-format expectation if extracted.
- [ ] **Step 2: Implement display changes.**
- [ ] **Step 3: Update docs** (`AGENTS.md` web section; product-deck capture/ledger/recurring pages) to state currency-selectable entry/recurring forms, draft currency preservation, edit currency lock and backend conversion.
- [ ] **Step 4: Run full gates** — `make web-check`, `make lint`, `make test`, `make uat` → all pass.
- [ ] **Step 5: Commit** `feat(web): keep original currency through entry forms`.

---

## Self-Review

- Spec coverage: Tasks 1–5 cover entry/draft/edit/recurring forms, mobile/desktop field order, display units, failure modes, docs and gates.
- Edge cases pinned in Review Focus: unsupported draft currency, old local draft, foreign edit units, currency switching, foreign recurring patch/display.
- No API or migration task because the backend already accepts and resolves currency/rates.
