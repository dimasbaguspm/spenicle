import { useState } from 'react'

import { List, ListItem } from '@/components/primitives/list'
import { buttonStyles } from '@/components/primitives/button'
import { DatePicker } from '@/components/primitives/date-picker'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { useRateSheet } from '@/hooks/queries/use-rates'
import { cn } from '@/lib/cn'
import { DateFormat, formatDate } from '@/lib/date'
import type { Currency, Rate, RateSheet } from '@/api/types'
import { tours } from '@/modules'

/** Stable crumbs: a new array on every render would re-render the trail for nothing. */
const rateCrumbs = [{ label: 'Manage', to: '/manage' }, { label: 'Rates' }] as const

/**
 * Everything the instance knows about what money is worth: one row per pair the ECB sheet carries,
 * read a day at a time. The day starts at today, and a day the sheet skipped answers with the
 * nearest earlier one, which the plate says outright.
 */
export function RatesPage() {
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
      <PageHeader
        tour={tours.rates}
        items={rateCrumbs}
        title="What a currency is worth"
        subtitle="The stored ECB sheet, one row per pair, for the day you pick."
      />

      <Panel>
        <div className="space-y-4 p-5 sm:p-6">
          <PanelHead
            eyebrow="Sheet"
            action={
              <Text as="p" tone="caption" className="text-text-faint">
                {sheet.isPending
                  ? 'Reading'
                  : rates.length === 0
                    ? 'none'
                    : `${rates.length} pairs`}
              </Text>
            }
          />

          <div className="max-w-xs">
            <Field label="Day">
              <DatePicker value={day} onValueChange={setDay} placeholder="today" />
            </Field>
          </div>

          {sheetDay === '' || sheetDay === day ? null : (
            <Text as="p" tone="caption" className="text-text-faint">
              No sheet for {formatDate(day, DateFormat.Day)}. This is the one from{' '}
              {formatDate(sheetDay, DateFormat.Day)}.
            </Text>
          )}

          {days.length === 0 ? null : (
            <div className="flex flex-wrap items-center gap-2">
              <Text as="p" tone="section" className="mr-1">
                Sheets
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
            {sheet.error.message}
          </Text>
        )}

        {rates.length === 0 ? (
          <Text as="p" tone="muted" className="border-border border-t p-5 sm:p-6">
            {sheet.isPending
              ? 'Reading the sheet'
              : 'Nothing stored yet. The worker reads the ECB sheet at boot, so a fresh instance has none until it runs.'}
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
  const symbols = new Map(currencies.map((currency) => [currency.code, currency.symbol]))

  return (
    <>
      <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:flex">
        <span className="min-w-0 flex-1">Currency</span>
        <span className="w-40 shrink-0 text-right">1 {base} buys</span>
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
