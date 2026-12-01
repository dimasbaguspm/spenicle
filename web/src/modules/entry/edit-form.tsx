import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { ComboboxField, DateField, Form, MoneyField, TextField } from '@/components/primitives/form'

import type { EntryEditValues } from './edit'

type Option = { label: string; value: string }

/**
 * The one form a client may change an entry with. Which fields are live is the caller's answer: a
 * two-leg entry takes its money here, and anything else keeps the money read-only and says why.
 */
export function EntryEditForm({
  values,
  editable,
  currency,
  payeeOptions,
  moneyOptions,
  categoryOptions,
  error,
  onSubmit,
  onCancel,
}: {
  values: EntryEditValues
  editable: boolean
  currency: string
  payeeOptions: Option[]
  moneyOptions: Option[]
  categoryOptions: Option[]
  error: string | undefined
  onSubmit: (next: EntryEditValues) => void
  onCancel: () => void
}) {
  return (
    <Panel>
      <PanelBody>
        <PanelHead eyebrow="Entry" />
        <Form<EntryEditValues>
          className="mt-4"
          defaultValues={values}
          submitLabel="Save entry"
          onCancel={onCancel}
          onSubmit={onSubmit}
        >
          {() => (
            <div className="grid gap-4 sm:grid-cols-2">
              {editable ? (
                <MoneyField<EntryEditValues>
                  name="amount"
                  label={`Amount ${currency}`}
                  placeholder="0"
                />
              ) : null}
              {editable ? (
                <ComboboxField<EntryEditValues>
                  name="categoryRef"
                  label="Category"
                  options={categoryOptions}
                  placeholder="pick a category"
                />
              ) : null}
              <TextField<EntryEditValues> name="note" label="Note" />
              <ComboboxField<EntryEditValues>
                name="payeeRef"
                label="Paid to"
                options={payeeOptions}
                placeholder="nobody in particular"
              />
              {editable ? (
                <ComboboxField<EntryEditValues>
                  name="accountRef"
                  label="Paid from"
                  options={moneyOptions}
                  placeholder="pick an account"
                />
              ) : null}
              <DateField<EntryEditValues> name="occurredOn" label="Day" />
            </div>
          )}
        </Form>
        {editable ? null : (
          <Text as="p" tone="caption" className="text-text-faint pt-3">
            This entry carries more than one money leg, so its postings are a reversal: change the
            day, the words and the merchant here, or reverse it and write the entry again.
          </Text>
        )}
        {error === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
            {error}
          </Text>
        )}
      </PanelBody>
    </Panel>
  )
}
