import type { Entry } from '@/shared/api/types'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Panel } from '@/shared/ui/primitives/panel'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { DateFormat, formatDate } from '@/shared/lib/date'
import type { MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'
import type { AccountIndex } from '@/shared/lib/account'

import { entryRow } from '../model/row'
import { PostingsPanel } from './postings-panel'

/** One end of a correction chain: the entry this row replaced, or the one that replaced it. */
function Chain({ label, target }: { label: string; target: string }) {
  return (
    <Fact label={label} layout="inline">
      <Link
        {...deeplink.entry(target)}
        className="text-text-muted hover:text-accent font-mono underline-offset-4 hover:underline"
      >
        {target.slice(0, 8)}
      </Link>
    </Fact>
  )
}

/**
 * One entry, whole: the postings on both sides, what each account is, and the metadata a row has
 * no room for. It reads an account from a category by the `kind` chip, not by a colour alone.
 */
export function EntryDetail({
  entry,
  accounts,
  scale,
}: {
  entry: Entry
  accounts: AccountIndex
  scale: MoneyScale
  onEditNote?: ((ref: string, note: string) => void) | undefined
}) {
  const { t } = useTranslation()
  const row = entryRow(entry, accounts, scale)

  return (
    <div className="space-y-6">
      <Panel>
        <div className="space-y-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <Text as="p" tone="section">
                {row.day}
              </Text>
              <Text as="h1" tone="display">
                <span className="text-text block truncate">{row.title}</span>
              </Text>
            </div>
            <div className="flex items-baseline gap-2">
              <Text
                as="p"
                tone="figure"
                className={`text-2xl ${row.outgoing ? '' : 'text-success'}`}
              >
                {row.outgoing ? '-' : '+'}
                {row.amount}
              </Text>
              <Text as="p" tone="caption" className="text-text-faint">
                {scale.currency}
              </Text>
            </div>
            {row.isReversed ? (
              <Text as="p" tone="caption" className="text-danger">
                {t('entry.detail.reversed')}
              </Text>
            ) : null}
          </div>
        </div>

        <Facts className="border-border grid gap-y-2 border-t px-5 py-4 text-sm sm:px-6">
          <Fact
            label={t('entry.detail.day')}
            layout="inline"
            mono
            value={formatDate(entry.occurred_on, DateFormat.Day)}
          />
          <Fact label={t('entry.detail.payee')} layout="inline">
            {entry.payee === undefined ? (
              absent
            ) : (
              <Link
                {...deeplink.payee(entry.payee.ref)}
                className="hover:text-accent underline-offset-4 hover:underline"
              >
                {entry.payee.name}
              </Link>
            )}
          </Fact>
          <Fact label={t('entry.detail.source')} layout="inline" value={entry.source ?? absent} />
          {typeof entry.reversal_of_ref === 'string' && entry.reversal_of_ref !== '' ? (
            <Chain label={t('entry.detail.replaces')} target={entry.reversal_of_ref} />
          ) : null}
          {typeof entry.reversed_by_ref === 'string' && entry.reversed_by_ref !== '' ? (
            <Chain label={t('entry.detail.replacedBy')} target={entry.reversed_by_ref} />
          ) : null}
          {entry.reconciled_at === undefined ? null : (
            <Fact
              label={t('entry.detail.reconciled')}
              layout="inline"
              value={formatDate(entry.reconciled_at, DateFormat.Day)}
            />
          )}
          {typeof entry.recurring_rule_ref === 'string' && entry.recurring_rule_ref !== '' ? (
            <Fact label={t('entry.detail.schedule')} layout="inline">
              <Link
                {...deeplink.recur(entry.recurring_rule_ref)}
                className="hover:text-accent underline-offset-4 hover:underline"
              >
                {t('entry.detail.fromRule')}
              </Link>
            </Fact>
          ) : null}
          <Fact label={t('entry.detail.ref')} layout="inline" mono value={entry.ref} />
        </Facts>
      </Panel>

      <PostingsPanel entry={entry} accounts={accounts} scale={scale} />
    </div>
  )
}
