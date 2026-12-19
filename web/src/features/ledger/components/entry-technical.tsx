import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Entry } from '@/shared/api/types'
import { Anchor, RefAnchor } from '@/shared/ui/primitives/anchor'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import type { MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'
import {
  accountKindLabel,
  accountName,
  isCategoryKind,
  type AccountIndex,
} from '@/shared/lib/account'

const sourceKeys: Record<string, string> = {
  manual: 'entry.source.typed',
  share: 'entry.source.shared',
  email: 'entry.source.mail',
  statement: 'entry.source.statement',
  recurring: 'entry.source.schedule',
  adjustment: 'entry.source.correction',
}

/** The folded audit view: short linked refs, posting columns and exchange-rate source. */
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
  const sourceKey = sourceKeys[entry.source ?? '']
  const source = sourceKey === undefined ? (entry.source ?? absent) : t(sourceKey as never)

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
            <dd className="text-text-muted font-mono break-all">
              <RefAnchor to="/ledger/$ref" value={entry.ref} />
            </dd>
            <dt className="text-text-faint">{t('entry.detail.source')}</dt>
            <dd className="text-text-muted font-mono">{source}</dd>
            {entry.reversal_of_ref === undefined || entry.reversal_of_ref === '' ? null : (
              <>
                <dt className="text-text-faint">{t('entry.detail.reversalOf')}</dt>
                <dd className="text-text-muted font-mono break-all">
                  <RefAnchor to="/ledger/$ref" value={entry.reversal_of_ref} />
                </dd>
              </>
            )}
            {entry.reversed_by_ref === undefined || entry.reversed_by_ref === '' ? null : (
              <>
                <dt className="text-text-faint">{t('entry.detail.reversedBy')}</dt>
                <dd className="text-text-muted font-mono break-all">
                  <RefAnchor to="/ledger/$ref" value={entry.reversed_by_ref} />
                </dd>
              </>
            )}
            {entry.recurring_rule_ref === undefined || entry.recurring_rule_ref === '' ? null : (
              <>
                <dt className="text-text-faint">{t('entry.detail.recurringPlan')}</dt>
                <dd className="text-text-muted font-mono break-all">
                  <RefAnchor to="/manage/recurring/$ref" value={entry.recurring_rule_ref} />
                </dd>
              </>
            )}
            <dt className="text-text-faint">{t('entry.detail.currency')}</dt>
            <dd className="text-text-muted font-mono">
              {t('entry.detail.currencyLine', {
                currency: entry.currency,
                base: scale.currency,
                units: scale.units,
              })}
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
                    <th className="py-1.5 pr-3 font-medium">{t('entry.detail.accountColumn')}</th>
                    <th className="py-1.5 pr-3 font-medium">{t('entry.detail.kindColumn')}</th>
                    <th className="py-1.5 pr-3 text-right font-medium">
                      {t('entry.detail.amountColumn')}
                    </th>
                    <th className="py-1.5 pr-3 text-right font-medium">
                      {t('entry.detail.baseAmountColumn')}
                    </th>
                    <th className="py-1.5 pr-3 font-medium">{t('entry.detail.rateColumn')}</th>
                    <th className="py-1.5 font-medium">{t('entry.detail.rateSourceColumn')}</th>
                  </tr>
                </thead>
                <tbody>
                  {postings.map((posting) => {
                    const account = accounts.get(posting.account_ref)
                    const accountTo = isCategoryKind(account?.kind)
                      ? ('/manage/categories/$ref' as const)
                      : ('/manage/accounts/$ref' as const)

                    return (
                      <tr
                        key={`${posting.account_ref}-${posting.amount_minor}-${posting.fx_rate ?? ''}`}
                        className="border-border text-text-muted border-t"
                      >
                        <td className="py-2 pr-3">
                          <Anchor
                            to={accountTo}
                            params={{ ref: posting.account_ref }}
                            className="text-text block"
                          >
                            {accountName(account)}
                          </Anchor>
                          <RefAnchor to={accountTo} value={posting.account_ref} className="block" />
                        </td>
                        <td className="py-2 pr-3">{accountKindLabel(account?.kind, t)}</td>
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
