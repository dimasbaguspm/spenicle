import { Link } from '@tanstack/react-router'
import { ArrowRight, Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { deeplink } from '@/lib/deeplink'
import { cn } from '@/lib/cn'

/** Everything the household holds right now, whatever window the rest of the screen shows. */
export function AssetsPanel({ figure, currency }: { figure: string; currency: string }) {
  return (
    <Panel className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
      <div className="space-y-1">
        <Text as="p" tone="section">
          Assets, all time
        </Text>
        <Text as="p" tone="figure" className="text-2xl">
          {figure}
          <span className="text-text-faint ml-2 text-sm">{currency}</span>
        </Text>
      </div>
      <Link {...deeplink.accounts()} className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}>
        Accounts
        <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
      </Link>
    </Panel>
  )
}

/** A ledger with nothing in it: the one screen that has to teach the vocabulary. */
export function EmptyLedgerPanel() {
  return (
    <Panel>
      <div className="max-w-prose space-y-3 p-6 sm:p-8">
        <Text as="p" tone="section">
          An empty ledger
        </Text>
        <Text as="h2" tone="title" className="text-2xl">
          Nothing logged yet
        </Text>
        <Text as="p" tone="muted" className="leading-relaxed">
          Log the next thing you pay for. It takes an amount, a category and the account it left,
          and the figures on this screen fill themselves in from then on.
        </Text>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Link
            {...deeplink.newEntry('manual')}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            Log an entry
          </Link>
          <Link
            {...deeplink.newAccount()}
            className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
          >
            Add an account
            <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
          </Link>
        </div>
      </div>
    </Panel>
  )
}

/** The plate a screen keeps for the last few rows, with the register one click away. */
export function LatestPanel({ children, empty }: { children: React.ReactNode; empty: boolean }) {
  return (
    <Panel>
      <div className="flex items-baseline justify-between gap-4 p-5 pb-0 sm:p-6 sm:pb-0">
        <Text as="p" tone="section">
          Latest entries
        </Text>
        <Link {...deeplink.ledger()} className="text-text-muted hover:text-accent text-xs">
          Register
        </Link>
      </div>
      {empty ? (
        <Text as="p" tone="muted" className="p-5 sm:p-6">
          Nothing in this window.
        </Text>
      ) : (
        <div className="mt-3">{children}</div>
      )}
    </Panel>
  )
}
