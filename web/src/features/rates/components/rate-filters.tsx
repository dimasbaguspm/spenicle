import { useTranslation } from 'react-i18next'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { SelectField, DateField } from '@/shared/ui/primitives/form'
import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import { Field } from '@/shared/ui/primitives/field'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import type { RateSort, RateView } from '../model/search'

export type RateDrawerValues = {
  day: string
  sort: RateSort
  view: RateView
}

const sortKeys: Record<RateSort, string> = {
  code: 'rates.sort.code',
  'rate-asc': 'rates.sort.ascending',
  'rate-desc': 'rates.sort.descending',
}

const viewKeys: Record<RateView, string> = {
  base: 'rates.view.base',
  quote: 'rates.view.quote',
}

/** The filter drawer body: pick a stored day or date, then choose how the sheet is ordered. */
export function RateFilterFields({ days }: { days: readonly string[] }) {
  const { t } = useTranslation()
  const form = useFormProvider<RateDrawerValues>()
  const day = form.watch('day')

  return (
    <div className="space-y-4">
      <DateField<RateDrawerValues> name="day" label={t('rates.day')} />

      {days.length === 0 ? null : (
        <Field label={t('rates.sheetDays')}>
          <div className="flex flex-wrap gap-1.5">
            {days.map((stored) => (
              <button
                key={stored}
                type="button"
                onClick={() => {
                  form.setValue('day', stored, { shouldDirty: true })
                }}
                className={cn(
                  'border-border text-text-muted hover:border-border-strong rounded-full border px-2.5 py-1 font-mono text-[0.6875rem] transition-colors',
                  day === stored && 'border-accent text-accent',
                )}
              >
                {formatDate(stored, DateFormat.Day)}
              </button>
            ))}
          </div>
          <Text as="p" tone="caption" className="text-text-faint">
            {t('rates.sheetDaysHint')}
          </Text>
        </Field>
      )}

      <SelectField<RateDrawerValues>
        name="sort"
        label={t('rates.sort.label')}
        options={(Object.keys(sortKeys) as RateSort[]).map((value) => ({
          value,
          label: t(sortKeys[value] as never),
        }))}
      />

      <SelectField<RateDrawerValues>
        name="view"
        label={t('rates.view.label')}
        options={(Object.keys(viewKeys) as RateView[]).map((value) => ({
          value,
          label: t(viewKeys[value] as never),
        }))}
      />
    </div>
  )
}
