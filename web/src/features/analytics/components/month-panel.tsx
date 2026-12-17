import { Link } from '@tanstack/react-router'

import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { RatioBand } from '@/shared/ui/primitives/ratio-band'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { absent } from '@/shared/lib/text'
import type { MoneyScale } from '@/shared/lib/money'
import { YearFlowLazy } from './year-flow-lazy'
import type { FlowMonth } from '../model/overview'

/**
 * The month and the six months before it, on one plate: the net on the left, the cash flow on the
 * right. Two questions a person opens the app for, and neither is a report.
 */
export function MonthPanel({
  label,
  net,
  spend,
  income,
  flow,
  scale,
  figure,
}: {
  label: string
  net: string | undefined
  spend: string | undefined
  income: string | undefined
  flow: readonly FlowMonth[]
  scale: MoneyScale
  figure: (minor: string) => string
}) {
  const { t } = useTranslation()
  const signed = net === undefined ? undefined : BigInt(net)

  return (
    <Panel className="divide-border grid divide-y lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
      <PanelBody gap="5">
        <Text as="p" tone="section">
          {label === '' ? t('dashboard.thisMonth') : label}
        </Text>

        <div className="space-y-1">
          <Text as="p" tone="caption" className="text-text-faint">
            Net
          </Text>
          <Text
            as="p"
            tone="figure"
            className={cn(
              'text-3xl',
              signed === undefined ? 'text-text' : signed > 0n ? 'text-success' : 'text-text',
            )}
          >
            {net === undefined ? absent : figure(net)}
            <span className="text-text-faint ml-2 text-sm">{scale.currency}</span>
          </Text>
        </div>

        <Facts className="grid grid-cols-2 gap-4">
          <Fact label={t('dashboard.spent')} value={spend === undefined ? absent : figure(spend)} />
          <Fact
            label={t('dashboard.received')}
            value={income === undefined ? absent : figure(income)}
          />
        </Facts>

        <RatioBand
          ariaLabel={t('dashboard.ratio', {
            out: share(spend, income),
            in: share(income, spend),
          })}
          segments={[
            {
              key: 'out',
              label: t('dashboard.outShare', { share: share(spend, income) }),
              fraction: magnitude(spend),
              tone: 'out',
            },
            {
              key: 'in',
              label: t('dashboard.inShare', { share: share(income, spend) }),
              fraction: magnitude(income),
              tone: 'in',
            },
          ]}
        />
      </PanelBody>

      <PanelBody gap="4">
        <div className="flex items-baseline justify-between gap-4">
          <Text as="p" tone="section">
            {t('dashboard.sixMonths')}
          </Text>
          <Link {...deeplink.analytics()} className="text-text-muted hover:text-accent text-xs">
            {t('dashboard.analytics')}
          </Link>
        </div>
        <YearFlowLazy months={flow} scale={scale} height="h-40" />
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
