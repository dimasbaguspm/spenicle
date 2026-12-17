import { useTranslation } from 'react-i18next'

import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DateField, Form, SelectField, TextField } from '@/shared/ui/primitives/form'
import { entryResolver } from '@/shared/lib/entry-form'
import type { MoneyScale } from '@/shared/lib/money'

import type { EntryEditValues } from '../model/edit'
import { SplitLines } from './split-lines'

type Option = { label: string; value: string }

/**
 * The one form a client may change an entry with. Which fields are live is the caller's answer: an
 * entry with one money leg and at least one category leg takes its money here, and anything else
 * keeps the money read-only and says why.
 */
export function EntryEditForm({
  values,
  editable,
  payeeOptions,
  moneyOptions,
  categoryOptions,
  scale,
  error,
  onSubmit,
  onCancel,
}: {
  values: EntryEditValues
  editable: boolean
  payeeOptions: Option[]
  moneyOptions: Option[]
  categoryOptions: Option[]
  scale: MoneyScale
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
          resolver={editable ? entryResolver : undefined}
          submitLabel={t('entry.composeForm.save')}
          onCancel={onCancel}
          onSubmit={onSubmit}
        >
          {(form) => (
            <div className="space-y-4">
              {editable ? <SplitLines form={form} options={categoryOptions} scale={scale} /> : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField<EntryEditValues> name="note" label={t('entry.composeForm.note')} />
                <SelectField<EntryEditValues>
                  name="payeeRef"
                  label={t('entry.composeForm.paidTo')}
                  options={payeeOptions}
                  placeholder={t('entry.composeForm.nobodyInParticular')}
                />
                {editable ? (
                  <SelectField<EntryEditValues>
                    name="accountRef"
                    label={t('entry.composeForm.paidFrom')}
                    options={moneyOptions}
                    placeholder={t('entry.composeForm.pickAccount')}
                  />
                ) : null}
                <DateField<EntryEditValues> name="occurredOn" label={t('entry.composeForm.day')} />
              </div>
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
