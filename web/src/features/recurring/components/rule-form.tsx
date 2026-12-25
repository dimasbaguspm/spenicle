import { useTranslation } from 'react-i18next'

import { useLocale } from '@/app/providers'
import type { Account, Payee } from '@/shared/api/types'
import { useMoney } from '@/shared/hooks/use-money'
import { Field } from '@/shared/ui/primitives/field'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { Text } from '@/shared/ui/primitives/text'
import { DateField, MoneyField, SelectField, TextField } from '@/shared/ui/primitives/form'
import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import { currencyLabel } from '@/shared/lib/currencies'
import { formatMoney, parseMoney, scaleForCurrency, type MoneyScale } from '@/shared/lib/money'
import { directions, isCategoryKind, isMoneyKind } from '@/shared/lib/account'

import { OccurrenceList } from './occurrence-list'
import { lastMinor, splitMinor } from '../model/split'
import type { RecurringFormValues } from '../model/form'

/**
 * The seven fields a rule needs, grouped as contact, cost and schedule. The last line reads the
 * schedule back as dates, because a cadence is only understood once it is seen.
 */
export function RecurringFields({
  accounts,
  payees,
  scale,
  lockedIdentity = false,
}: {
  accounts: readonly Account[]
  payees: readonly Payee[]
  scale: MoneyScale
  /** editing keeps payee, account and category immutable on the API: show only what can change */
  lockedIdentity?: boolean | undefined
}) {
  const { t } = useTranslation()
  const { language } = useLocale()
  const { currencies } = useMoney()
  const form = useFormProvider<RecurringFormValues>()
  const categoryRef = form.watch('categoryRef')
  const cadence = form.watch('cadence')
  const nextDueOn = form.watch('nextDueOn')
  const mode = form.watch('mode') === 'total' ? 'total' : 'amount'
  const total = form.watch('total')
  const times = Number(form.watch('times') === '' ? '0' : form.watch('times'))
  const selectedCurrency = form.watch('currency') || scale.currency
  const selectedScale = scaleForCurrency(selectedCurrency, scale)
  const split =
    mode === 'total' && total.trim() !== '' && times > 1
      ? parseMoney(total, selectedScale.units)
      : undefined
  const currencyOptions =
    currencies.length > 0
      ? currencies.map((row) => ({ label: currencyLabel(row.code, language), value: row.code }))
      : [{ label: currencyLabel(scale.currency, language), value: scale.currency }]

  const categories = accounts.filter((account) => isCategoryKind(account.kind) && !account.archived)
  const income = accounts.find((account) => account.ref === categoryRef)?.kind === 'income'

  const categoryOptions = [
    { label: t('recurring.form.noCategory'), value: '' },
    ...categories.map((account) => ({ label: account.name, value: account.ref })),
  ]

  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind))
    .map((account) => ({ label: account.name, value: account.ref }))

  const kinds = directions.map((direction) => ({
    value: direction.value,
    label: t(direction.key),
  }))
  const modes: { value: string; label: string }[] = [
    { value: 'amount', label: t('recurring.form.each') },
    { value: 'total', label: t('recurring.form.split') },
  ]
  const cadences: { value: string; label: string }[] = [
    { value: 'monthly', label: t('recurring.cadence.monthly') },
    { value: 'weekly', label: t('recurring.cadence.weekly') },
    { value: 'yearly', label: t('recurring.cadence.yearly') },
    { value: 'daily', label: t('recurring.cadence.daily') },
  ]

  return (
    <div className="space-y-6">
      {lockedIdentity ? null : (
        <section className="space-y-4">
          <Text as="h2" tone="section">
            {t('recurring.form.identitySection')}
          </Text>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t('recurring.form.kind')}>
              <SegmentGroup
                block
                value={income ? 'income' : 'expense'}
                options={kinds}
                onValueChange={(next) => {
                  form.setValue(
                    'categoryRef',
                    categories.find((row) => row.kind === next)?.ref ?? '',
                    { shouldDirty: true },
                  )
                }}
              />
            </Field>
            <SelectField<RecurringFormValues>
              name="categoryRef"
              label={t('recurring.form.category')}
              options={categoryOptions}
              placeholder={t('recurring.form.pickCategory')}
            />
            <SelectField<RecurringFormValues>
              name="payeeRef"
              label={income ? t('recurring.form.receivedFrom') : t('recurring.form.paidTo')}
              options={payees.map((payee) => ({ label: payee.name, value: payee.ref }))}
              placeholder={t('recurring.form.pickPayee')}
            />
            <SelectField<RecurringFormValues>
              name="accountRef"
              label={income ? t('recurring.form.paidInto') : t('recurring.form.paidFrom')}
              options={accountOptions}
              placeholder={t('recurring.form.pickAccount')}
            />
          </div>
        </section>
      )}

      <section className={lockedIdentity ? 'space-y-4' : 'border-border space-y-4 border-t pt-5'}>
        <Text as="h2" tone="section">
          {t('recurring.form.costSection')}
        </Text>
        <Field label={t('recurring.form.cost')}>
          <SegmentGroup
            block
            value={mode}
            options={modes}
            onValueChange={(next) => {
              form.setValue('mode', next, { shouldDirty: true })
            }}
          />
        </Field>

        {lockedIdentity ? (
          <div className="space-y-2">
            <Field label={t('recurring.form.currency')}>
              <Text as="p" tone="body" className="text-sm">
                {currencyLabel(selectedCurrency, language)}
              </Text>
            </Field>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('recurring.form.currencyLocked')}
            </Text>
          </div>
        ) : (
          <SelectField<RecurringFormValues>
            name="currency"
            label={t('recurring.form.currency')}
            options={currencyOptions}
            placeholder={t('form.pickCurrency')}
          />
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {mode === 'total' ? (
            <MoneyField<RecurringFormValues>
              name="total"
              label={t('recurring.form.total')}
              placeholder={t('recurring.form.totalPlaceholder')}
              units={selectedScale.units}
            />
          ) : (
            <MoneyField<RecurringFormValues>
              name="amount"
              label={t('recurring.form.amount')}
              placeholder="0"
              units={selectedScale.units}
            />
          )}

          <TextField<RecurringFormValues>
            name="times"
            label={t('recurring.form.times')}
            placeholder={
              mode === 'total'
                ? t('recurring.form.timesPlaceholderTotal')
                : t('recurring.form.timesPlaceholderForever')
            }
            inputMode="numeric"
          />
        </div>

        {split === undefined ? null : (
          <Text as="p" tone="caption" className="text-text-faint">
            {t('recurring.form.splitNote', {
              count: times,
              first: times - 1,
              each: formatMoney(splitMinor(split.toMinor(), times), selectedScale.units).toDisplay(
                selectedScale.currency,
              ),
              last: formatMoney(lastMinor(split.toMinor(), times), selectedScale.units).toDisplay(
                selectedScale.currency,
              ),
            })}
          </Text>
        )}
      </section>

      <section className="border-border space-y-4 border-t pt-5">
        <Text as="h2" tone="section">
          {t('recurring.form.scheduleSection')}
        </Text>
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField<RecurringFormValues>
            name="cadence"
            label={t('recurring.form.cadence')}
            options={cadences}
          />
          <DateField<RecurringFormValues> name="nextDueOn" label={t('recurring.form.firstDue')} />
        </div>
        <OccurrenceList cadence={cadence} first={nextDueOn} times={times} />
      </section>
    </div>
  )
}
