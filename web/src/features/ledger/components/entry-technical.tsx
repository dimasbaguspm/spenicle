import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Entry } from '@/shared/api/types'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import type { MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'
import { accountName, type AccountIndex } from '@/shared/lib/account'

/** The folded audit view: raw refs, posting columns and exchange-rate source stay one click away. */
export function EntryTechnicalDetails({
  entry,
  accounts,
  scale,
}: {
  entry: Entry
  accounts: AccountIndex
  scale: MoneyScale
}) {
  const { t } = useTranslation()
  const postings = entry.postings ?? []

  return (
    <Panel>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <span className="min-w-0">
            <Text as="span" tone="section" className="block">
              {t('entry.detail.technical')}
            </Text>
            <Text as="span" tone="caption" className="text-text-faint mt-1 block">
              {t('entry.detail.technicalHint')}
            </Text>
          </span>
          <ChevronDown
            className="text-text-faint size-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden="true"
            strokeWidth={1.75}
          />
        </summary>

        <div className="border-border space-y-4 border-t px-5 py-4 sm:px-6">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs">
            <dt className="text-text-faint">{t('entry.detail.entryRef')}</dt>
            <dd className="text-text-muted font-mono break-all">{entry.ref}</dd>
            <dt className="text-text-faint">{t('entry.detail.source')}</dt>
            <dd className="text-text-muted font-mono">{entry.source ?? absent}</dd>
            {entry.reversal_of_ref === undefined || entry.reversal_of_ref === '' ? null : (
              <>
                <dt className="text-text-faint">reversal_of_ref</dt>
                <dd className="text-text-muted font-mono break-all">{entry.reversal_of_ref}</dd>
              </>
            )}
            {entry.reversed_by_ref === undefined || entry.reversed_by_ref === '' ? null : (
              <>
                <dt className="text-text-faint">reversed_by_ref</dt>
                <dd className="text-text-muted font-mono break-all">{entry.reversed_by_ref}</dd>
              </>
            )}
            {entry.recurring_rule_ref === undefined || entry.recurring_rule_ref === '' ? null : (
              <>
                <dt className="text-text-faint">recurring_rule_ref</dt>
                <dd className="text-text-muted font-mono break-all">{entry.recurring_rule_ref}</dd>
              </>
            )}
            <dt className="text-text-faint">currency</dt>
            <dd className="text-text-muted font-mono">
              {entry.currency} · base {scale.currency} ({scale.units} minor units)
            </dd>
          </dl>

          <div className="space-y-2">
            <Text as="p" tone="section" className="text-text-faint">
              {t('entry.detail.rawPostings')}
            </Text>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-left font-mono text-[0.6875rem]">
                <thead>
                  <tr className="text-text-faint">
                    <th className="py-1.5 pr-3 font-medium">account_ref / name</th>
                    <th className="py-1.5 pr-3 font-medium">kind</th>
                    <th className="py-1.5 pr-3 text-right font-medium">amount_minor</th>
                    <th className="py-1.5 pr-3 text-right font-medium">base_amount_minor</th>
                    <th className="py-1.5 pr-3 font-medium">fx_rate</th>
                    <th className="py-1.5 font-medium">fx_source</th>
                  </tr>
                </thead>
                <tbody>
                  {postings.map((posting) => {
                    const account = accounts.get(posting.account_ref)

                    return (
                      <tr
                        key={`${posting.account_ref}-${posting.amount_minor}-${posting.fx_rate ?? ''}`}
                        className="border-border text-text-muted border-t"
                      >
                        <td className="py-2 pr-3">
                          <span className="text-text block">{accountName(account)}</span>
                          <span className="text-text-faint block">{posting.account_ref}</span>
                        </td>
                        <td className="py-2 pr-3">{account?.kind ?? absent}</td>
                        <td className="py-2 pr-3 text-right">{posting.amount_minor}</td>
                        <td className="py-2 pr-3 text-right">
                          {posting.base_amount_minor ?? absent}
                        </td>
                        <td className="py-2 pr-3">{posting.fx_rate ?? absent}</td>
                        <td className="py-2">{posting.fx_source ?? absent}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <Text as="p" tone="caption" className="text-text-faint">
            {t('entry.postings.note')}
          </Text>
        </div>
      </details>
    </Panel>
  )
}
