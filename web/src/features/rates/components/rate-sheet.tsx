import { Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useLocale } from '@/app/providers'
import { currencyName } from '@/shared/lib/currencies'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import type { Currency, Rate } from '@/shared/api/types'

import { displayRate, invertRate } from '../model/convert'
import type { RateView } from '../model/search'

function valueOf(rate: Rate, view: RateView): string {
  return view === 'quote'
    ? (invertRate(rate.rate) ?? displayRate(rate.rate))
    : displayRate(rate.rate)
}

/** The sheet rows, as a card stack on a phone and a compact table from sm up. */
export function RateSheet({
  rates,
  currencies,
  base,
  view,
  favorites,
  onFavorite,
}: {
  rates: readonly Rate[]
  currencies: readonly Currency[]
  base: string
  view: RateView
  favorites: ReadonlySet<string>
  onFavorite: (code: string) => void
}) {
  const { t } = useTranslation()
  const { language } = useLocale()
  const byCode = new Map(currencies.map((currency) => [currency.code, currency]))

  return (
    <>
      <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:flex">
        <span className="min-w-0 flex-1">{t('rates.currency')}</span>
        <span className="w-44 shrink-0 text-right">
          {view === 'quote' ? t('rates.buysInverse', { base }) : t('rates.buys', { base })}
        </span>
      </div>
      <List>
        {rates.map((rate) => {
          const currency = byCode.get(rate.quote)
          const pinned = favorites.has(rate.quote)
          const value = valueOf(rate, view)

          return (
            <ListItem key={rate.ref} className="border-border/70 border-t first:border-t-0">
              <div className="flex items-center gap-3 px-4 py-3 text-sm sm:px-6">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <button
                    type="button"
                    aria-label={
                      pinned
                        ? t('rates.unpin', { currency: rate.quote })
                        : t('rates.pin', { currency: rate.quote })
                    }
                    title={
                      pinned
                        ? t('rates.unpin', { currency: rate.quote })
                        : t('rates.pin', { currency: rate.quote })
                    }
                    aria-pressed={pinned}
                    onClick={() => {
                      onFavorite(rate.quote)
                    }}
                    className={cn(
                      'focus-visible:ring-accent/50 flex size-8 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none',
                      pinned ? 'text-accent' : 'text-text-faint hover:text-text',
                    )}
                  >
                    <Star
                      className="size-3.5"
                      fill={pinned ? 'currentColor' : 'none'}
                      aria-hidden="true"
                      strokeWidth={1.75}
                    />
                  </button>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2">
                      <Text as="span" tone="body" className="text-text font-medium">
                        {rate.quote}
                      </Text>
                      {currency?.symbol === '' || currency === undefined ? null : (
                        <Text as="span" tone="caption" className="text-text-faint">
                          {currency.symbol}
                        </Text>
                      )}
                    </span>
                    <Text as="span" tone="caption" className="text-text-faint block truncate">
                      {currencyName(rate.quote, language)}
                    </Text>
                  </span>
                </div>
                <Text as="span" tone="figure" className="w-44 shrink-0 text-right">
                  {value}
                </Text>
              </div>
            </ListItem>
          )
        })}
      </List>
    </>
  )
}
