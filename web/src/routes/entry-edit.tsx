import { useNavigate, useParams } from '@tanstack/react-router'

import type { EntryPatch } from '@/api/types'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { ComboboxField, DateField, Form, TextField } from '@/components/primitives/form'
import { useEntry, usePatchEntry } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees } from '@/hooks/queries/use-payees'
import { useMoney } from '@/hooks/use-money'
import { formatMoney, parseMoney } from '@/lib/money'
import { accountIndex, isCategoryKind, isMoneyKind } from '@/modules'

type EntryEditValues = {
  note: string
  occurredOn: string
  payeeRef: string
  amount: string
  accountRef: string
  categoryRef: string
}

/**
 * One form for everything a client may change on an entry: the day, the words, the merchant and the
 * money. A save that leaves the postings where they were is written in place, and one that moves them
 * asks the API for a correction, so the page never decides which of the two happened.
 */
export function EntryEditPage() {
  const { ref } = useParams({ from: '/ledger/$ref/edit' })
  const navigate = useNavigate()
  const entry = useEntry(ref)
  const meta = useMeta()
  const payees = usePayees()
  const money = useMoney()
  const patch = usePatchEntry()

  const accounts = meta.data?.accounts ?? []
  const index = accountIndex(accounts)
  // the form reads its defaults once, so it may only mount when the entry and the account index are
  // both here: a mount that raced the index showed an empty amount and no refs
  const row = entry.data !== undefined && meta.data !== undefined ? entry.data : undefined
  const legs =
    row === undefined
      ? undefined
      : {
          money: row.postings.find((posting) => isMoneyKind(index.get(posting.account_ref)?.kind)),
          category: row.postings.find((posting) =>
            isCategoryKind(index.get(posting.account_ref)?.kind),
          ),
        }

  // a two-leg entry is the shape every screen writes; anything else keeps its money read-only here
  const editable =
    row !== undefined &&
    row.postings.length === 2 &&
    legs?.money !== undefined &&
    legs.category !== undefined

  const values =
    row === undefined
      ? undefined
      : {
          note: row.note ?? '',
          occurredOn: row.occurred_on,
          payeeRef: row.payee?.ref ?? '',
          amount:
            legs?.category === undefined
              ? ''
              : formatMoney(legs.category.amount_minor, money.scale.units).absolute().toDecimal(),
          accountRef: legs?.money?.account_ref ?? '',
          categoryRef: legs?.category?.account_ref ?? '',
        }

  // a currency is the transaction's, so the money leg is offered only accounts that hold it: the
  // picker never invites a USD entry onto an IDR balance, which no rule would refuse later
  const sameCurrency = accounts.filter((account) => account.currency === row?.currency)
  const moneyAccounts = sameCurrency.filter((account) => isMoneyKind(account.kind))
  const moneyOptions = (
    moneyAccounts.length === 0
      ? accounts.filter((account) => isMoneyKind(account.kind))
      : moneyAccounts
  ).map((account) => ({ label: account.name, value: account.ref }))
  const categoryOptions = accounts
    .filter((account) => isCategoryKind(account.kind) && !account.archived)
    .map((account) => ({ label: account.name, value: account.ref }))
  const payeeOptions = [
    { label: 'No payee', value: '' },
    ...(payees.data?.payees ?? []).map((payee) => ({ label: payee.name, value: payee.ref })),
  ]

  const submit = (next: EntryEditValues) => {
    const body: EntryPatch = {
      note: next.note,
      occurred_on: next.occurredOn,
      payee_ref: next.payeeRef,
    }

    if (editable && legs?.category !== undefined && legs.money !== undefined) {
      const magnitude = parseMoney(next.amount, money.scale.units).toMinor()
      const size = BigInt(magnitude) < 0n ? -BigInt(magnitude) : BigInt(magnitude)
      // the direction is the entry's own: an income credits the category and debits the account
      const incoming = BigInt(legs.money.amount_minor) > 0n
      const categoryMinor = incoming ? -size : size

      body.postings = [
        { account_ref: next.accountRef, amount_minor: (-categoryMinor).toString() },
        { account_ref: next.categoryRef, amount_minor: categoryMinor.toString() },
      ]
    }

    patch.mutate(
      { ref, body },
      {
        // a correction answers its replacement, so the page follows the entry it wrote
        onSuccess: (saved) => {
          void navigate({ to: '/ledger/$ref', params: { ref: saved.ref } })
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        items={[
          { label: 'Ledger', to: '/ledger' },
          { label: 'Entry', to: `/ledger/${ref}` },
          { label: 'Edit' },
        ]}
        title="Edit entry"
        subtitle="A save that moves no money rewrites the row; one that moves it keeps both rows and takes the tick back."
      />

      {entry.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {entry.error.message}
        </Text>
      )}

      {values === undefined ? null : (
        <Panel>
          <PanelBody>
            <PanelHead eyebrow="Entry" />
            <Form<EntryEditValues>
              className="mt-4"
              defaultValues={values}
              submitLabel="Save entry"
              onCancel={() => void navigate({ to: '/ledger/$ref', params: { ref } })}
              onSubmit={submit}
            >
              {() => (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField<EntryEditValues> name="note" label="Note" />
                  <DateField<EntryEditValues> name="occurredOn" label="Day" />
                  <ComboboxField<EntryEditValues>
                    name="payeeRef"
                    label="Paid to"
                    options={payeeOptions}
                    placeholder="nobody in particular"
                  />
                  {editable ? (
                    <>
                      <TextField<EntryEditValues>
                        name="amount"
                        label={`Amount ${money.scale.currency}`}
                        placeholder="0"
                        inputMode="decimal"
                      />
                      <ComboboxField<EntryEditValues>
                        name="accountRef"
                        label="Paid from"
                        options={moneyOptions}
                        placeholder="pick an account"
                      />
                      <ComboboxField<EntryEditValues>
                        name="categoryRef"
                        label="Category"
                        options={categoryOptions}
                        placeholder="pick a category"
                      />
                    </>
                  ) : null}
                </div>
              )}
            </Form>
            {editable ? null : (
              <Text as="p" tone="caption" className="text-text-faint pt-3">
                This entry carries more than one money leg, so its postings are a reversal: change
                the day, the words and the merchant here, or reverse it and write the entry again.
              </Text>
            )}
            {patch.error === null ? null : (
              <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
                {patch.error.message}
              </Text>
            )}
          </PanelBody>
        </Panel>
      )}
    </div>
  )
}
