import { Link } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { RatioBand } from '@/shared/ui/primitives/ratio-band'
import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { absent } from '@/shared/lib/text'
import type { MoneyScale } from '@/shared/lib/money'
import { YearFlowLazy } from './year-flow-lazy'
import type { FlowMonth } from '../model/overview'

const desktopQuery = '(min-width: 1024px)'

function isDesktopNow(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(desktopQuery).matches
  )
}

/**
 * The month and the six months before it, on one plate: the net on the left, the cash flow on the
 * right. On a phone the summary stays in front and the chart folds down, so waiting work and the
 * latest entries are not pushed half a screen away.
 */
export function MonthPanel({
  label,
  net,
  spend,
  income,
  flow,
  scale,
  figure,
  hidden = false,
}: {
  label: string
  net: string | undefined
  spend: string | undefined
  income: string | undefined
  flow: readonly FlowMonth[]
  scale: MoneyScale
  figure: (minor: string) => string
  hidden?: boolean | undefined
}) {
  const { t } = useTranslation()
  const [desktop, setDesktop] = useState(isDesktopNow)
  const [open, setOpen] = useState(false)
  const signed = net === undefined ? undefined : BigInt(net)
  const outShare = share(spend, income)
  const inShare = share(income, spend)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return
    }

    const media = window.matchMedia(desktopQuery)
    const sync = () => {
      setDesktop(media.matches)
      if (media.matches) {
        setOpen(true)
      }
    }
    sync()
    media.addEventListener('change', sync)

    return () => {
      media.removeEventListener('change', sync)
    }
  }, [])

  const chartHeight = desktop ? 'h-40' : 'h-36'
  const chart = <YearFlowLazy months={flow} scale={scale} height={chartHeight} />

  return (
    <Panel className="divide-border grid min-w-0 divide-y lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
      <PanelBody pad="none" className="space-y-4 p-4 sm:space-y-5 sm:p-6">
        <Text as="p" tone="section">
          {label === '' ? t('dashboard.thisMonth') : label}
        </Text>

        <div className="space-y-1">
          <Text as="p" tone="caption" className="text-text-faint">
            {t('dashboard.net')}
          </Text>
          <Text
            as="p"
            tone="figure"
            className={cn(
              'text-[1.75rem] leading-tight sm:text-3xl',
              signed === undefined || hidden
                ? 'text-text'
                : signed > 0n
                  ? 'text-success'
                  : 'text-text',
            )}
          >
            {net === undefined ? absent : <BalanceValue value={figure(net)} hidden={hidden} />}
            <span className="text-text-faint ml-2 text-sm">{scale.currency}</span>
          </Text>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="border-border/70 bg-surface-raised/35 rounded-md border p-3">
            <div className="text-text-faint flex items-center justify-between gap-2 text-[0.6875rem] tracking-[0.12em] uppercase">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="bg-primary/80 size-1.5 rounded-full" />
                {t('dashboard.spent')}
              </span>
              <span className="normal-case tabular-nums">{outShare}</span>
            </div>
            <Text as="p" tone="figure" className="text-text mt-1.5 text-sm leading-none">
              {spend === undefined ? (
                absent
              ) : (
                <BalanceValue value={figure(spend)} hidden={hidden} />
              )}
            </Text>
          </div>
          <div className="border-border/70 bg-surface-raised/35 rounded-md border p-3">
            <div className="text-text-faint flex items-center justify-between gap-2 text-[0.6875rem] tracking-[0.12em] uppercase">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="bg-success/80 size-1.5 rounded-full" />
                {t('dashboard.received')}
              </span>
              <span className="normal-case tabular-nums">{inShare}</span>
            </div>
            <Text as="p" tone="figure" className="text-text mt-1.5 text-sm leading-none">
              {income === undefined ? (
                absent
              ) : (
                <BalanceValue value={figure(income)} hidden={hidden} />
              )}
            </Text>
          </div>
        </div>

        <RatioBand
          showLegend={false}
          ariaLabel={t('dashboard.ratio', { out: outShare, in: inShare })}
          segments={[
            {
              key: 'out',
              label: t('dashboard.outShare', { share: outShare }),
              fraction: magnitude(spend),
              tone: 'out',
            },
            {
              key: 'in',
              label: t('dashboard.inShare', { share: inShare }),
              fraction: magnitude(income),
              tone: 'in',
            },
          ]}
        />
      </PanelBody>

      <PanelBody pad="none" className="space-y-3 p-4 sm:space-y-4 sm:p-6">
        <div className="flex items-baseline justify-between gap-4">
          <Text as="p" tone="section">
            {t('dashboard.sixMonths')}
          </Text>
          <Link {...deeplink.analytics()} className="text-text-muted hover:text-accent text-xs">
            {t('dashboard.analytics')}
          </Link>
        </div>
        <div className="text-text-faint flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.6875rem]">
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="bg-feature-analytics-series-income size-1.5 rounded-full"
            />
            {t('analytics.flow.in')}
          </span>
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="bg-feature-analytics-series-spend size-1.5 rounded-full"
            />
            {t('analytics.flow.out')}
          </span>
        </div>
        {desktop ? (
          chart
        ) : (
          <>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => {
                setOpen((current) => !current)
              }}
              className="border-border bg-surface-raised/35 text-text-muted hover:border-border-strong hover:text-text flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs transition-colors"
            >
              <span>{open ? t('dashboard.hideSixMonths') : t('dashboard.showSixMonths')}</span>
              <ChevronDown
                className={cn('size-3.5 transition-transform', !open && '-rotate-90')}
                aria-hidden="true"
                strokeWidth={2}
              />
            </button>
            {open ? chart : null}
          </>
        )}
      </PanelBody>
    </Panel>
  )
}

/** The size of a month's money, unsigned: a band is a length, and a minus is not a width. */
const magnitude = (minor: string | undefined): number => {
  if (minor === undefined) {
    return 0
  }

  const value = BigInt(minor)

  return Number(value < 0n ? -value : value)
}

/** The part of the two directions this one is, as a whole-number percentage. */
const share = (minor: string | undefined, other: string | undefined): string => {
  const mine = magnitude(minor)
  const theirs = magnitude(other)

  if (mine + theirs === 0) {
    return '0%'
  }

  return `${String(Math.round((mine / (mine + theirs)) * 100))}%`
}
