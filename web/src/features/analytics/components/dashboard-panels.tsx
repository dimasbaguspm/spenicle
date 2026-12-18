import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Eye, EyeOff, Plus } from 'lucide-react'

import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { EmptyState, LedgerGlyph } from '@/shared/ui/primitives/empty'
import { Panel } from '@/shared/ui/primitives/panel'
import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { Text } from '@/shared/ui/primitives/text'
import { useBalanceVisibility } from '@/app/providers'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'

/** Everything the household holds right now, whatever window the rest of the screen shows. */
export function AssetsPanel({ figure, currency }: { figure: string; currency: string }) {
  const { t } = useTranslation()
  const { hidden, toggle } = useBalanceVisibility()
  const label = hidden ? t('balance.show') : t('balance.hide')

  return (
    <Panel className="flex min-w-0 flex-wrap items-end justify-between gap-x-4 gap-y-2 p-4 sm:p-6">
      <div className="min-w-0 space-y-1">
        <Text as="p" tone="section">
          {t('dashboard.assets')}
        </Text>
        <div className="flex flex-wrap items-center gap-1.5">
          <Text as="p" tone="figure" className="text-2xl leading-tight break-words">
            <BalanceValue value={figure} hidden={hidden} />
            <span className="text-text-faint ml-1.5 text-xs sm:ml-2 sm:text-sm">{currency}</span>
          </Text>
          <Button
            type="button"
            tone="ghost"
            size="sm"
            className="size-8 shrink-0 px-0"
            aria-label={label}
            title={label}
            aria-pressed={hidden}
            onClick={toggle}
          >
            {hidden ? (
              <EyeOff className="size-4" aria-hidden="true" strokeWidth={1.75} />
            ) : (
              <Eye className="size-4" aria-hidden="true" strokeWidth={1.75} />
            )}
          </Button>
        </div>
      </div>
      <Link
        {...deeplink.accounts()}
        className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }), 'shrink-0')}
      >
        {t('dashboard.accounts')}
        <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
      </Link>
    </Panel>
  )
}

/** A ledger with nothing in it: the one screen that has to teach the vocabulary. */
export function EmptyLedgerPanel() {
  const { t } = useTranslation()

  return (
    <Panel>
      <EmptyState
        glyph={<LedgerGlyph />}
        title={t('dashboard.nothingLogged')}
        action={
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                {...deeplink.newEntry('manual')}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                {t('dashboard.logEntry')}
              </Link>
              <Link
                {...deeplink.newAccount()}
                className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
              >
                {t('dashboard.addAccount')}
                <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
              </Link>
            </div>
          </>
        }
      >
        {t('dashboard.emptyBody')}
      </EmptyState>
    </Panel>
  )
}

/** The plate a screen keeps for the last few rows, with the register one click away. */
export function LatestPanel({ children, empty }: { children: React.ReactNode; empty: boolean }) {
  const { t } = useTranslation()

  return (
    <Panel>
      <div className="flex items-baseline justify-between gap-4 p-4 pb-0 sm:p-6 sm:pb-0">
        <Text as="p" tone="section">
          {t('dashboard.latest')}
        </Text>
        <Link {...deeplink.ledger()} className="text-text-muted hover:text-accent text-xs">
          {t('dashboard.register')}
        </Link>
      </div>
      {empty ? (
        <EmptyState glyph={<LedgerGlyph />} title={t('dashboard.windowEmpty')}>
          {t('dashboard.windowEmptyBody')}
        </EmptyState>
      ) : (
        <div className="mt-3">{children}</div>
      )}
    </Panel>
  )
}
