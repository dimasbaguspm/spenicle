import type { Entry, Payee } from '@/shared/api/types'
import { useTranslation } from 'react-i18next'

import { Anchor } from '@/shared/ui/primitives/anchor'
import { Panel } from '@/shared/ui/primitives/panel'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { DateFormat, formatDate } from '@/shared/lib/date'
import type { MoneyScale } from '@/shared/lib/money'
import type { AccountIndex } from '@/shared/lib/account'

import { entryRow } from '../model/row'
import { payeeIndex } from '../model/entry-appearance'
import { EntryGlyph, PayeeGlyph } from './entry-glyph'
import { EntryTechnicalDetails } from './entry-technical'
import { PostingsPanel } from './postings-panel'

const sourceKeys: Record<string, string> = {
  manual: 'entry.source.typed',
  share: 'entry.source.shared',
  email: 'entry.source.mail',
  statement: 'entry.source.statement',
  recurring: 'entry.source.schedule',
  adjustment: 'entry.source.correction',
}

/**
 * One entry, told as a story first: what happened, how much moved and between which accounts.
 * The raw posting columns and references live under Technical details.
 */
export function EntryDetail({
  entry,
  accounts,
  payees,
  scale,
}: {
  entry: Entry
  accounts: AccountIndex
  payees?: readonly Payee[] | undefined
  scale: MoneyScale
  onEditNote?: ((ref: string, note: string) => void) | undefined
}) {
  const { t } = useTranslation()
  const row = entryRow(entry, accounts, scale)
  const payeesByRef = payeeIndex(payees ?? [])
  const sourceKey = sourceKeys[entry.source ?? '']
  const source = sourceKey === undefined ? (entry.source ?? '') : t(sourceKey as never)

  return (
    <div className="space-y-6">
      <Panel>
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <Text as="p" tone="section">
                {row.day}
              </Text>
              <div className="flex items-center gap-3">
                <EntryGlyph entry={entry} accounts={accounts} payees={payeesByRef} size="md" />
                <Text as="h1" tone="display" className="block min-w-0">
                  <span className="text-text block truncate">{row.title}</span>
                </Text>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {row.isReversed ? (
                  <span className="border-danger/50 text-danger inline-flex items-center rounded-full border px-2 py-0.5 text-[0.6875rem]">
                    {t('entry.detail.reversed')}
                  </span>
                ) : null}
                {entry.reconciled_at === undefined ? null : (
                  <span className="border-success/40 text-success inline-flex items-center rounded-full border px-2 py-0.5 text-[0.6875rem]">
                    {t('entry.detail.reconciled')}
                  </span>
                )}
              </div>
            </div>
            <div className="text-left sm:text-right">
              <Text
                as="p"
                tone="figure"
                className={`text-2xl ${row.outgoing ? 'text-text' : 'text-success'}`}
              >
                {row.outgoing ? '−' : '+'}
                {row.amount}
              </Text>
              <Text as="p" tone="caption" className="text-text-faint">
                {scale.currency}
              </Text>
            </div>
          </div>

          <Facts className="border-border grid gap-y-2 border-t pt-4 text-sm">
            <Fact label={t('entry.detail.payee')} layout="inline">
              {entry.payee === undefined ? (
                t('entry.composeForm.noPayee')
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <PayeeGlyph payee={payeesByRef.get(entry.payee.ref)} />
                  <Anchor {...deeplink.payee(entry.payee.ref)}>{entry.payee.name}</Anchor>
                </span>
              )}
            </Fact>
            <Fact label={t('entry.register.when')} layout="inline">
              {formatDate(entry.occurred_on, DateFormat.Day)}
            </Fact>
            <Fact label={t('entry.detail.recorded')} layout="inline" value={source} />
            {entry.reconciled_at === undefined ? null : (
              <Fact
                label={t('entry.detail.reconciled')}
                layout="inline"
                value={formatDate(entry.reconciled_at, DateFormat.Day)}
              />
            )}
            {entry.reversal_of_ref === undefined || entry.reversal_of_ref === '' ? null : (
              <Fact label={t('entry.detail.replaces')} layout="inline">
                <Anchor {...deeplink.entry(entry.reversal_of_ref)}>
                  {t('entry.detail.viewEarlier')}
                </Anchor>
              </Fact>
            )}
            {entry.reversed_by_ref === undefined || entry.reversed_by_ref === '' ? null : (
              <Fact label={t('entry.detail.replacedBy')} layout="inline">
                <Anchor {...deeplink.entry(entry.reversed_by_ref)}>
                  {t('entry.detail.viewLater')}
                </Anchor>
              </Fact>
            )}
            {entry.recurring_rule_ref === undefined || entry.recurring_rule_ref === '' ? null : (
              <Fact label={t('entry.detail.schedule')} layout="inline">
                <Anchor {...deeplink.recur(entry.recurring_rule_ref)}>
                  {t('entry.detail.fromRule')}
                </Anchor>
              </Fact>
            )}
          </Facts>
        </div>
      </Panel>

      <PostingsPanel entry={entry} accounts={accounts} scale={scale} />

      <EntryTechnicalDetails entry={entry} accounts={accounts} scale={scale} />
    </div>
  )
}
