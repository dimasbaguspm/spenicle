import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'

import type { AuditSummary } from '../model/heading'

/** Matched and still-to-check as two readable facts, masked together with every other balance. */
export function AuditFigures({ summary }: { summary: AuditSummary }) {
  const { t } = useTranslation()
  const over = summary.state === 'overMatched'

  return (
    <div className="border-border/70 grid w-full grid-cols-2 gap-3 border-t pt-3 text-left sm:flex sm:w-auto sm:items-baseline sm:justify-end sm:gap-3 sm:border-0 sm:pt-0 sm:text-right">
      <div className="min-w-0 space-y-0.5 sm:flex sm:items-baseline sm:gap-1.5 sm:space-y-0">
        <Text
          as="p"
          tone="section"
          className="text-text-faint text-[0.625rem] sm:tracking-normal sm:normal-case"
        >
          {t('account.audit.matched')}
        </Text>
        <Text as="p" tone="caption" className="text-text-muted tabular-nums">
          {summary.matched}
        </Text>
      </div>
      <span className="text-text-faint hidden sm:inline" aria-hidden="true">
        ·
      </span>
      <div className="min-w-0 space-y-0.5 sm:flex sm:items-baseline sm:gap-1.5 sm:space-y-0">
        <Text
          as="p"
          tone="section"
          className="text-text-faint text-[0.625rem] sm:tracking-normal sm:normal-case"
        >
          {t(over ? 'account.audit.overMatched' : 'account.audit.stillToCheck')}
        </Text>
        <Text
          as="p"
          tone="caption"
          className={over ? 'text-warning tabular-nums' : 'text-text-muted tabular-nums'}
        >
          {summary.remaining}
        </Text>
      </div>
    </div>
  )
}
