import { Link } from '@tanstack/react-router'

import { Facts, Fact } from '@/components/primitives/facts'
import { Panel, PanelBody } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'
import { deeplink } from '@/lib/deeplink'
import { absent } from '@/lib/text'
import type { MoneyScale } from '@/lib/money'
import { YearFlow } from './year-flow'
import type { FlowMonth } from './overview'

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
  const signed = net === undefined ? undefined : BigInt(net)

  return (
    <Panel className="divide-border grid divide-y lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
      <PanelBody gap="5">
        <Text as="p" tone="section">
          {label === '' ? 'This month' : label}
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
          <Fact label="Spent" value={spend === undefined ? absent : figure(spend)} />
          <Fact label="Received" value={income === undefined ? absent : figure(income)} />
        </Facts>
      </PanelBody>

      <PanelBody gap="4">
        <div className="flex items-baseline justify-between gap-4">
          <Text as="p" tone="section">
            Six months in cash
          </Text>
          <Link {...deeplink.analytics()} className="text-text-muted hover:text-accent text-xs">
            Analytics
          </Link>
        </div>
        <YearFlow months={flow} scale={scale} height="h-40" />
      </PanelBody>
    </Panel>
  )
}
