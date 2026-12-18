import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiError } from '@/shared/hooks/use-api-error'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { DatePicker } from '@/shared/ui/primitives/date-picker'
import { Field } from '@/shared/ui/primitives/field'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { useRateSheet } from '../queries'
import { cn } from '@/shared/lib/cn'
import { DateFormat, formatDate } from '@/shared/lib/date'
import type { Currency, Rate, RateSheet } from '@/shared/api/types'
import { useRatesCopy } from '../copy'

/**
 * Everything the instance knows about what money is worth: one row per pair the ECB sheet carries,
 * read a day at a time. The day starts at today, and a day the sheet skipped answers with the
 * nearest earlier one, which the plate says outright.
 */
export function RatesPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useRatesCopy()
  const [day, setDay] = useState(() => formatDate(new Date(), DateFormat.Iso))
  const sheet = useRateSheet(day)
  const meta = useMeta()
  const money = useMoney()

  const rates = sheet.data?.rates ?? []
  const days = sheet.data?.days ?? []
  const sheetDay = sheet.data?.on_date ?? ''
  const currencies = meta.data?.currencies ?? []
  const base = rates[0]?.base ?? money.scale.currency

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <div className="space-y-4 p-5 sm:p-6">
          <PanelHead
            eyebrow={t('rates.eyebrow')}
            action={
              <Text as="p" tone="caption" className="text-text-faint">
                {sheet.isPending
                  ? t('rates.reading')
                  : rates.length === 0
                    ? t('rates.none')
                    : t('rates.pairs', { count: rates.length })}
              </Text>
            }
          />

          <div className="max-w-xs">
            <Field label={t('rates.day')}>
              <DatePicker value={day} onValueChange={setDay} placeholder={t('rates.today')} />
            </Field>
          </div>

          {sheetDay === '' || sheetDay === day ? null : (
            <Text as="p" tone="caption" className="text-text-faint">
              {t('rates.noSheetFor', {
                day: formatDate(day, DateFormat.Day),
                other: formatDate(sheetDay, DateFormat.Day),
              })}
            </Text>
          )}

          {days.length === 0 ? null : (
            <div className="flex flex-wrap items-center gap-2">
              <Text as="p" tone="section" className="mr-1">
                {t('credential.sheets')}
              </Text>
              {days.map((stored) => (
                <button
                  key={stored}
                  type="button"
                  onClick={() => {
                    setDay(stored)
                  }}
                  className={cn(
                    buttonStyles({ tone: 'quiet', size: 'sm' }),
                    stored === sheetDay ? 'border-accent text-accent' : 'text-text-muted',
                  )}
                >
                  {formatDate(stored, DateFormat.Day)}
                </button>
              ))}
            </div>
          )}
        </div>

        {sheet.error === null ? null : (
          <Text as="p" tone="caption" className="text-danger px-5 pb-5 sm:px-6" role="alert">
            {apiError(sheet.error)}
          </Text>
        )}

        {rates.length === 0 ? (
          <Text as="p" tone="muted" className="border-border border-t p-5 sm:p-6">
            {sheet.isPending ? t('rates.reading') : t('rates.empty')}
          </Text>
        ) : (
          <SheetTable rates={rates} base={base} currencies={currencies} />
        )}
      </Panel>
    </div>
  )
}

function SheetTable({
  rates,
  base,
  currencies,
}: {
  rates: RateSheet['rates']
  base: string
  currencies: readonly Currency[]
}) {
  const { t } = useTranslation()
  const symbols = new Map(currencies.map((currency) => [currency.code, currency.symbol]))

  return (
    <>
      <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:flex">
        <span className="min-w-0 flex-1">{t('rates.currency')}</span>
        <span className="w-40 shrink-0 text-right">{t('rates.buys', { base })}</span>
      </div>
      <List>
        {rates.map((rate) => (
          <ListItem key={rate.ref} className="border-border/70 border-t first:border-t-0">
            <RateRow rate={rate} symbol={symbols.get(rate.quote) ?? ''} />
          </ListItem>
        ))}
      </List>
    </>
  )
}

function RateRow({ rate, symbol }: { rate: Rate; symbol: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 text-sm sm:px-6">
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <Text as="span" tone="body" className="text-text font-medium">
          {rate.quote}
        </Text>
        {symbol === '' ? null : (
          <Text as="span" tone="caption" className="text-text-faint">
            {symbol}
          </Text>
        )}
      </span>
      <Text as="span" tone="figure" className="w-40 shrink-0 text-right">
        {rate.rate}
      </Text>
    </div>
  )
}
