import { ArrowLeftRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'

import { useLocale } from '@/app/providers'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { currencyLabel } from '@/shared/lib/currencies'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { formatMoney, parseMoney } from '@/shared/lib/money'
import { Button } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { Panel } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import type { Currency } from '@/shared/api/types'

import { convertMinor, displayRate } from '../model/convert'
import { useRate } from '../queries'

const defaultAmount = '100000'

/** A small exact converter so a person can answer “how much is that in …” on the same page. */
export function RateConverter({
  codes,
  currencies,
  baseDefault,
  day,
}: {
  codes: readonly string[]
  currencies: readonly Currency[]
  baseDefault: string
  day: string
}) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const money = useMoney()
  const { language } = useLocale()
  const fallbackOther = codes.find((code) => code !== baseDefault) ?? baseDefault
  const defaultTo = codes.includes('USD') && baseDefault !== 'USD' ? 'USD' : fallbackOther
  const [from, setFrom] = useState(baseDefault)
  const [to, setTo] = useState(defaultTo)
  const [amount, setAmount] = useState(defaultAmount)
  const rate = useRate(from, to, day)

  const unitsOf = (code: string): number =>
    currencies.find((currency) => currency.code === code)?.minor_units ?? money.scale.units
  const fromUnits = unitsOf(from)
  const toUnits = unitsOf(to)
  const same = from === to
  const parsedAmount = (() => {
    if (amount.trim() === '') {
      return
    }

    try {
      return parseMoney(amount, fromUnits).toMinor()
    } catch {
      return
    }
  })()
  const result =
    same && parsedAmount !== undefined
      ? parsedAmount
      : parsedAmount !== undefined && rate.data !== undefined
        ? convertMinor(BigInt(parsedAmount), fromUnits, rate.data.rate, toUnits)
        : undefined
  const options = codes.map((code) => ({ value: code, label: currencyLabel(code, language) }))
  const label = result === undefined ? '—' : formatMoney(result.toString(), toUnits).toDisplay()

  return (
    <Panel className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Text as="h2" tone="section">
          {t('rates.converter.title')}
        </Text>
        <Text as="p" tone="caption" className="text-text-faint">
          {t('rates.converter.hint')}
        </Text>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,11rem)_auto_minmax(0,11rem)] sm:items-end">
        <Field label={t('rates.converter.amount')}>
          <TextInput
            value={amount}
            inputMode="decimal"
            placeholder="0"
            onChange={(event) => {
              setAmount(event.target.value)
            }}
          />
        </Field>
        <Field label={t('rates.converter.from')}>
          <SelectInput
            value={from}
            options={options}
            onChange={(next) => {
              setFrom(next)
            }}
          />
        </Field>
        <Button
          type="button"
          tone="quiet"
          size="md"
          className="size-10 px-0"
          aria-label={t('rates.converter.swap')}
          title={t('rates.converter.swap')}
          onClick={() => {
            setFrom(to)
            setTo(from)
          }}
        >
          <ArrowLeftRight className="size-4" aria-hidden="true" strokeWidth={1.75} />
        </Button>
        <Field label={t('rates.converter.to')}>
          <SelectInput
            value={to}
            options={options}
            onChange={(next) => {
              setTo(next)
            }}
          />
        </Field>
      </div>

      <div className="border-border flex flex-wrap items-end justify-between gap-3 border-t pt-4">
        <div className="min-w-0 space-y-1">
          {same ? (
            <Text as="p" tone="caption" className="text-text-faint">
              {t('rates.converter.same')}
            </Text>
          ) : rate.isPending ? (
            <Text as="p" tone="caption" className="text-text-faint">
              {t('rates.converter.reading')}
            </Text>
          ) : rate.error === null && rate.data !== undefined ? (
            <>
              <Text as="p" tone="caption" className="text-text-muted">
                {t('rates.converter.rateLine', {
                  from,
                  to,
                  value: displayRate(rate.data.rate),
                })}
              </Text>
              <Text as="p" tone="caption" className="text-text-faint">
                {t('rates.converter.effective', {
                  day: formatDate(rate.data.on_date, DateFormat.Day),
                })}
              </Text>
            </>
          ) : (
            <Text as="p" tone="caption" className="text-danger" role="alert">
              {rate.error === null ? t('rates.converter.unavailable') : apiError(rate.error)}
            </Text>
          )}
        </div>
        <Text as="p" tone="figure" className="text-text text-2xl leading-none break-words">
          {label}
          <span className="text-text-faint ml-2 text-xs sm:text-sm">{to}</span>
        </Text>
      </div>
    </Panel>
  )
}
