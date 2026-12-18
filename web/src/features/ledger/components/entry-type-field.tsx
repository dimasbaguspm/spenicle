import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, type LucideIcon } from 'lucide-react'
import { Controller, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Field } from '@/shared/ui/primitives/field'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import type { EntryFormValues, EntryType } from '@/shared/lib/entry-form'

type TypeOption = {
  value: EntryType
  labelKey:
    | 'entry.composeForm.typeExpense'
    | 'entry.composeForm.typeIncome'
    | 'entry.composeForm.typeTransfer'
  hintKey:
    | 'entry.composeForm.typeExpenseHint'
    | 'entry.composeForm.typeIncomeHint'
    | 'entry.composeForm.typeTransferHint'
  Icon: LucideIcon
}

const typeOptions: readonly TypeOption[] = [
  {
    value: 'expense',
    labelKey: 'entry.composeForm.typeExpense',
    hintKey: 'entry.composeForm.typeExpenseHint',
    Icon: ArrowUpRight,
  },
  {
    value: 'income',
    labelKey: 'entry.composeForm.typeIncome',
    hintKey: 'entry.composeForm.typeIncomeHint',
    Icon: ArrowDownLeft,
  },
  {
    value: 'transfer',
    labelKey: 'entry.composeForm.typeTransfer',
    hintKey: 'entry.composeForm.typeTransferHint',
    Icon: ArrowLeftRight,
  },
]

/** Expense / Income / Transfer as one radio group with the selected option's sentence below. */
export function EntryTypeField({
  form,
  onChange,
}: {
  form: UseFormReturn<EntryFormValues>
  onChange: (next: EntryType) => void
}) {
  const { t } = useTranslation()

  return (
    <Controller
      control={form.control}
      name="type"
      render={({ field }) => {
        const current = (field.value ?? 'expense') as EntryType
        const hintKey =
          typeOptions.find((option) => option.value === current)?.hintKey ??
          'entry.composeForm.typeExpenseHint'

        return (
          <Field label={t('entry.composeForm.type')}>
            <div className="space-y-2">
              <div
                role="radiogroup"
                aria-label={t('entry.composeForm.type')}
                className="grid grid-cols-3 gap-2"
              >
                {typeOptions.map((option) => {
                  const active = current === option.value

                  return (
                    <label
                      key={option.value}
                      className={cn(
                        'border-border relative flex cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2 py-2.5 text-center text-[0.8125rem] font-medium transition-colors',
                        'has-[:focus-visible]:ring-ui-focus-ring has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-ui-focus-ring-offset',
                        active
                          ? 'border-accent bg-primary-soft text-text'
                          : 'bg-surface-sunken/30 text-text-muted hover:border-border-strong',
                      )}
                    >
                      <input
                        type="radio"
                        name={field.name}
                        value={option.value}
                        checked={active}
                        onChange={() => {
                          onChange(option.value)
                        }}
                        className="sr-only"
                      />
                      <option.Icon
                        className="size-4 shrink-0"
                        aria-hidden="true"
                        strokeWidth={1.75}
                      />
                      <span>{t(option.labelKey)}</span>
                    </label>
                  )
                })}
              </div>
              <Text as="p" tone="caption" className="text-text-muted">
                {t(hintKey)}
              </Text>
            </div>
          </Field>
        )
      }}
    />
  )
}
