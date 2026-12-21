import { useTranslation } from 'react-i18next'

import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DateField, Form, SelectField } from '@/shared/ui/primitives/form'
import { entryResolver } from '@/shared/lib/entry-form'
import type { MoneyScale } from '@/shared/lib/money'

import type { EntryEditValues } from '../model/edit'
import { AmountField } from './amount-field'
import { NoteField } from './note-field'
import { SplitLines } from './split-lines'

type Option = { label: string; value: string }

/**
 * The one form a client may change an entry with: a category entry edits its lines and money leg;
 * a transfer edits its two accounts and amount. Anything else keeps its money read-only and says
 * why.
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
  const transfer = values.type === 'transfer'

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
              {editable && !transfer ? (
                <SplitLines form={form} options={categoryOptions} scale={scale} />
              ) : null}

              {editable && transfer ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField<EntryEditValues>
                    name="accountRef"
                    label={t('entry.composeForm.transferFrom')}
                    options={moneyOptions}
                    placeholder={t('entry.composeForm.pickFromAccount')}
                  />
                  <SelectField<EntryEditValues>
                    name="toAccountRef"
                    label={t('entry.composeForm.transferTo')}
                    options={moneyOptions}
                    placeholder={t('entry.composeForm.pickToAccount')}
                  />
                  <div className="sm:col-span-2">
                    <AmountField
                      name="lines.0.amount"
                      label={t('entry.composeForm.amount', { currency: scale.currency })}
                      scale={scale}
                    />
                  </div>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <NoteField<EntryEditValues>
                  name="note"
                  label={t(transfer ? 'entry.composeForm.whatWasIt' : 'entry.composeForm.note')}
                />
                {transfer ? null : (
                  <SelectField<EntryEditValues>
                    name="payeeRef"
                    label={
                      values.type === 'income'
                        ? t('entry.composeForm.receivedFrom')
                        : t('entry.composeForm.paidTo')
                    }
                    options={payeeOptions}
                    placeholder={t('entry.composeForm.nobodyInParticular')}
                  />
                )}
                {editable && !transfer ? (
                  <SelectField<EntryEditValues>
                    name="accountRef"
                    label={
                      values.type === 'income'
                        ? t('entry.composeForm.receivedIn')
                        : t('entry.composeForm.paidFrom')
                    }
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
