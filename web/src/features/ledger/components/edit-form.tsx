import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/shared/api/types'
import { useLocale } from '@/app/providers'
import { Field } from '@/shared/ui/primitives/field'
import { currencyLabel } from '@/shared/lib/currencies'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DateField, Form } from '@/shared/ui/primitives/form'
import { entryResolver } from '@/shared/lib/entry-form'
import type { MoneyScale } from '@/shared/lib/money'

import type { EntryEditValues, EditConversion } from '../model/edit'
import { CategorySuggestion } from './manual-entry'
import { ConvertedTotalField } from './converted-total-field'
import { ManualFields } from './new-entry-fields'
import { NoteField } from './note-field'
import { PayeeField } from './payee-field'

/**
 * The one form a client may change an entry with: an editable entry uses the same fields, order and
 * pickers as a new one, while an entry with irregular money lines keeps them read-only and only lets
 * the day, note and payee move.
 */
export function EntryEditForm({
  values,
  editable,
  accounts,
  payees,
  scale,
  conversion,
  error,
  onSubmit,
  onCancel,
}: {
  values: EntryEditValues
  editable: boolean
  accounts: readonly Account[]
  payees: readonly Payee[]
  scale: MoneyScale
  conversion?: EditConversion | undefined
  error: string | undefined
  onSubmit: (next: EntryEditValues) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const { language } = useLocale()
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
          {(form) =>
            editable ? (
              <ManualFields
                form={form}
                accounts={accounts}
                payees={payees}
                scale={scale}
                currencyLocked
                afterLines={
                  conversion === undefined ? undefined : (
                    <ConvertedTotalField conversion={conversion} entryScale={scale} />
                  )
                }
                persistDraft={false}
                keepArchivedAccounts
                renderSuggestion={({ direction, onPick }) => (
                  <CategorySuggestion
                    form={form}
                    accounts={accounts}
                    direction={direction}
                    onPick={onPick}
                  />
                )}
              />
            ) : (
              <div className="space-y-4">
                <NoteField<EntryEditValues> name="note" label={t('entry.composeForm.whatWasIt')} />
                {transfer ? null : (
                  <PayeeField
                    form={form}
                    payees={payees}
                    label={
                      values.type === 'income'
                        ? t('entry.composeForm.receivedFrom')
                        : t('entry.composeForm.paidTo')
                    }
                  />
                )}
                <Field label={t('entry.composeForm.currency')}>
                  <Text as="p" tone="body" className="text-sm">
                    {currencyLabel(values.currency || scale.currency, language)}
                  </Text>
                </Field>
                <Text as="p" tone="caption" className="text-text-faint">
                  {t('entry.composeForm.currencyLocked')}
                </Text>
                <DateField<EntryEditValues> name="occurredOn" label={t('entry.composeForm.day')} />
              </div>
            )
          }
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
