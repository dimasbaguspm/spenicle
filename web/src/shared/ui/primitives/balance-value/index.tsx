import { useTranslation } from 'react-i18next'

import { balanceMask } from '@/shared/lib/balance'
import { cn } from '@/shared/lib/cn'

type BalanceValueProps = {
  value: string
  hidden: boolean
  className?: string | undefined
}

/**
 * A balance figure, or the shared mask when balances are hidden. The real value is never
 * rendered into the DOM or the accessible name while hidden.
 */
export function BalanceValue({ value, hidden, className }: BalanceValueProps) {
  const { t } = useTranslation()

  if (!hidden) {
    return <>{value}</>
  }

  return (
    <span className={cn('inline-flex items-baseline', className)}>
      <span aria-hidden="true" className="tracking-[0.12em]">
        {balanceMask}
      </span>
      <span className="sr-only">{t('balance.hidden')}</span>
    </span>
  )
}
