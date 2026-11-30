import type { Entry } from '@/api/types'
import { Link } from '@tanstack/react-router'

import { Panel } from '@/components/primitives/panel'
import { Facts, Fact } from '@/components/primitives/facts'
import { Text } from '@/components/primitives/text'
import { DateFormat, formatDate } from '@/lib/date'
import type { MoneyScale } from '@/lib/money'
import { absent } from '@/lib/text'
import type { AccountIndex } from '@/modules/account'

import { entryRow } from './row'
import { PostingsPanel } from './postings-panel'

/** One end of a correction chain: the entry this row replaced, or the one that replaced it. */
function Chain({ label, target }: { label: string; target: string }) {
  return (
    <Fact label={label} layout="inline">
      <Link
        to="/ledger/$ref"
        params={{ ref: target }}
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
                reversed
              </Text>
            ) : null}
          </div>
        </div>

        <Facts className="border-border grid gap-y-2 border-t px-5 py-4 text-sm sm:px-6">
          <Fact
            label="Day"
            layout="inline"
            mono
            value={formatDate(entry.occurred_on, DateFormat.Day)}
          />
          <Fact label="Payee" layout="inline">
            {entry.payee === undefined ? (
              absent
            ) : (
              <Link
                to="/manage/payees/$ref"
                params={{ ref: entry.payee.ref }}
                className="hover:text-accent underline-offset-4 hover:underline"
              >
                {entry.payee.name}
              </Link>
            )}
          </Fact>
          <Fact label="Source" layout="inline" value={entry.source ?? absent} />
          {typeof entry.reversal_of_ref === 'string' && entry.reversal_of_ref !== '' ? (
            <Chain label="Replaces" target={entry.reversal_of_ref} />
          ) : null}
          {typeof entry.reversed_by_ref === 'string' && entry.reversed_by_ref !== '' ? (
            <Chain label="Replaced by" target={entry.reversed_by_ref} />
          ) : null}
          {entry.reconciled_at === undefined ? null : (
            <Fact
              label="Reconciled"
              layout="inline"
              value={formatDate(entry.reconciled_at, DateFormat.Day)}
            />
          )}
          {typeof entry.recurring_rule_ref === 'string' && entry.recurring_rule_ref !== '' ? (
            <Fact label="Schedule" layout="inline">
              <Link
                to="/manage/recurring/$ref"
                params={{ ref: entry.recurring_rule_ref }}
                className="hover:text-accent underline-offset-4 hover:underline"
              >
                From a recurring rule
              </Link>
            </Fact>
          ) : null}
          <Fact label="Ref" layout="inline" mono value={entry.ref} />
        </Facts>
      </Panel>

      <PostingsPanel entry={entry} accounts={accounts} scale={scale} />
    </div>
  )
}
