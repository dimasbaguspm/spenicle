import { useTranslation } from 'react-i18next'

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
  const { t } = useTranslation()

  return (
    <Panel>
      <PanelBody>
        <PanelHead eyebrow={t('entry.composeForm.eyebrow')} />
        <Form<EntryEditValues>
          className="mt-4"
          defaultValues={values}
          submitLabel={t('entry.composeForm.save')}
          onCancel={onCancel}
          onSubmit={onSubmit}
        >
          {() => (
            <div className="grid gap-4 sm:grid-cols-2">
              {editable ? (
                <MoneyField<EntryEditValues>
                  name="amount"
                  label={t('entry.composeForm.amount', { currency })}
                  placeholder="0"
                />
              ) : null}
              {editable ? (
                <ComboboxField<EntryEditValues>
                  name="categoryRef"
                  label={t('entry.composeForm.category')}
                  options={categoryOptions}
                  placeholder={t('entry.composeForm.pickCategory')}
                />
              ) : null}
              <TextField<EntryEditValues> name="note" label={t('entry.composeForm.note')} />
              <ComboboxField<EntryEditValues>
                name="payeeRef"
                label={t('entry.composeForm.paidTo')}
                options={payeeOptions}
                placeholder={t('entry.composeForm.nobodyInParticular')}
              />
              {editable ? (
                <ComboboxField<EntryEditValues>
                  name="accountRef"
                  label={t('entry.composeForm.paidFrom')}
                  options={moneyOptions}
                  placeholder={t('entry.composeForm.pickAccount')}
                />
              ) : null}
              <DateField<EntryEditValues> name="occurredOn" label={t('entry.composeForm.day')} />
            </div>
          )}
        </Form>
        {editable ? null : (
          <Text as="p" tone="caption" className="text-text-faint pt-3">
            {t('entry.composeForm.locked')}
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
