import { useNavigate, useSearch } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useDrawerRouter, useDrawerSlot, useLocale } from '@/app/providers'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { storageKeys } from '@/shared/constant/storage'
import { currencyName } from '@/shared/lib/currencies'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { QueryDrawer } from '@/shared/ui/primitives/form'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import type { Currency, Rate } from '@/shared/api/types'

import type { RatesSearch } from '../model/search'
import { compareRates } from '../model/convert'
import { ratesFilterCount, ratesSearch as parseRatesSearch } from '../model/search'
import { useRateSheet } from '../queries'
import { RateConverter } from '../components/rate-converter'
import { RateFilterFields, type RateDrawerValues } from '../components/rate-filters'
import { RateSheet } from '../components/rate-sheet'
import { RatesToolbar } from '../components/rates-toolbar'
import { useRatesCopy } from '../copy'

const noCurrencies: readonly Currency[] = []
const noRates: readonly Rate[] = []

const todayIso = (): string => formatDate(new Date(), DateFormat.Iso)

function storedFavorites(): ReadonlySet<string> {
  try {
    const raw = window.localStorage.getItem(storageKeys.rateFavorites)
    const parsed: unknown = raw === null ? [] : JSON.parse(raw)

    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [],
    )
  } catch {
    return new Set()
  }
}

/** Exchange-rate explorer: read the stored sheet, narrow it, pin currencies and convert a pair. */
export function RatesPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useRatesCopy()
  const navigate = useNavigate({ from: '/manage/rates' })
  const search = useSearch({ from: '/manage/rates' })
  const meta = useMeta()
  const money = useMoney()
  const { language } = useLocale()
  const { isOpen, openDrawer, closeDrawer } = useDrawerRouter()
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(storedFavorites)
  const today = todayIso()
  const day = search.day ?? today
  const sheet = useRateSheet(day)
  const rates = sheet.data?.rates ?? noRates
  const days = sheet.data?.days ?? []
  const sheetDay = sheet.data?.on_date ?? ''
  const currencies = meta.data?.currencies ?? noCurrencies
  const base = rates[0]?.base ?? money.scale.currency
  const view = search.view ?? 'base'
  const sort = search.sort ?? 'code'
  const query = (search.q ?? '').trim().toLowerCase()
  const pinned = search.pinned === '1'
  const opened = isOpen('rates-filters', 'rates')

  const update = (next: RatesSearch) => {
    void navigate({ search: parseRatesSearch({ ...next }), replace: true })
  }

  const setSearchField = (patch: Partial<RatesSearch>) => {
    update(parseRatesSearch({ ...search, ...patch }))
  }

  const toggleFavorite = (code: string) => {
    setFavorites((current) => {
      const next = new Set(current)

      if (next.has(code)) {
        next.delete(code)
      } else {
        next.add(code)
      }

      try {
        window.localStorage.setItem(storageKeys.rateFavorites, JSON.stringify([...next]))
      } catch {
        /* private windows can refuse storage; the star still works for this view */
      }

      return next
    })
  }

  useDrawerSlot({
    kind: 'rates-filters',
    drawerId: 'rates',
    render: (controls) => (
      <QueryDrawer<RateDrawerValues>
        open={controls.open}
        onOpenChange={controls.onOpenChange}
        label={t('rates.filters.title')}
        description={t('rates.filters.description')}
        values={{ day, sort, view }}
        onApply={(values) => {
          setSearchField({
            day: values.day === '' ? undefined : values.day,
            sort: values.sort === 'code' ? undefined : values.sort,
            view: values.view === 'base' ? undefined : values.view,
          })
        }}
        onClear={() => {
          update({})
        }}
        clearDisabled={ratesFilterCount(search) === 0}
        normalize={(values) => ({
          day: values.day ?? '',
          sort: values.sort ?? 'code',
          view: values.view ?? 'base',
        })}
        submitLabel={t('common.apply')}
        finalFocusEl={controls.finalFocusEl}
      >
        <RateFilterFields days={days} />
      </QueryDrawer>
    ),
  })

  const currenciesByCode = useMemo(
    () => new Map(currencies.map((currency) => [currency.code, currency])),
    [currencies],
  )

  const filtered = useMemo(() => {
    const matches = rates.filter((rate) => {
      if (pinned && !favorites.has(rate.quote)) {
        return false
      }

      if (query === '') {
        return true
      }

      const symbol = currenciesByCode.get(rate.quote)?.symbol ?? ''
      const name = currencyName(rate.quote, language)

      return [rate.quote, name, symbol].join(' ').toLowerCase().includes(query)
    })

    return matches.toSorted((left, right) => {
      if (sort === 'rate-asc') {
        return compareRates(left.rate, right.rate)
      }

      if (sort === 'rate-desc') {
        return compareRates(right.rate, left.rate)
      }

      return left.quote.localeCompare(right.quote)
    })
  }, [currenciesByCode, favorites, language, pinned, query, rates, sort])

  const codes = rates.length === 0 ? [base] : [base, ...rates.map((rate) => rate.quote)]

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <RatesToolbar
        search={search}
        onChange={update}
        opened={opened}
        onOpenFilters={() => {
          if (opened) {
            closeDrawer()
          } else {
            openDrawer('rates-filters', 'rates')
          }
        }}
      />

      {rates.length > 0 ? (
        <RateConverter codes={codes} currencies={currencies} baseDefault={base} day={day} />
      ) : null}

      <Panel>
        <div className="space-y-3 p-5 sm:p-6">
          <PanelHead
            eyebrow={t('rates.eyebrow')}
            action={
              <Text as="p" tone="caption" className="text-text-faint">
                {sheet.isPending
                  ? t('rates.reading')
                  : rates.length === 0
                    ? t('rates.none')
                    : filtered.length === rates.length
                      ? t('rates.pairs', { count: rates.length })
                      : t('rates.showing', { shown: filtered.length, total: rates.length })}
              </Text>
            }
          />

          {sheetDay === '' || sheetDay === day ? null : (
            <Text as="p" tone="caption" className="text-text-faint">
              {t('rates.noSheetFor', {
                day: formatDate(day, DateFormat.Day),
                other: formatDate(sheetDay, DateFormat.Day),
              })}
            </Text>
          )}

          {sheetDay === '' ? null : (
            <Text as="p" tone="caption" className="text-text-faint">
              {t('rates.sheetEffective', { day: formatDate(sheetDay, DateFormat.Day) })}
            </Text>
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
        ) : filtered.length === 0 ? (
          <Text as="p" tone="muted" className="border-border border-t p-5 sm:p-6">
            {pinned && favorites.size === 0 ? t('rates.emptyPinned') : t('rates.emptyFiltered')}
          </Text>
        ) : (
          <RateSheet
            rates={filtered}
            currencies={currencies}
            base={base}
            view={view}
            favorites={favorites}
            onFavorite={toggleFavorite}
          />
        )}
      </Panel>
    </div>
  )
}
