import { Link } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Entry } from '@/shared/api/types'
import { Icon } from '@/shared/ui/primitives/icon'
import { Text } from '@/shared/ui/primitives/text'
import { Time } from '@/shared/ui/primitives/time'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'
import { kindIcon, type AccountIndex } from '@/shared/lib/account'

import { EntryAmount } from './entry-amount'
import { EntrySource } from './entry-source'
import { EntrySplitLines } from './entry-split-lines'
import { ReconciledMark } from '@/shared/ui/primitives/reconcile-box'
import { monthGroups } from '../model/month-groups'
import { useLocale } from '@/app/providers'
import { entryLines, entryRow } from '../model/row'

/** A comfortable feed for reading and phones: one card per entry, grouped by month. */
export function EntryCardList({
  entries,
  accounts,
  scale,
}: {
  entries: readonly Entry[]
  accounts: AccountIndex
  scale: MoneyScale
}) {
  const { t } = useTranslation()
  const { language } = useLocale()
  const groups = monthGroups(
    entries.map((entry) => entryRow(entry, accounts, scale)),
    language,
  )
  const byRef = new Map(entries.map((entry) => [entry.ref, entry]))
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set())

  const toggle = (ref: string) => {
    setOpen((current) => {
      const next = new Set(current)

      if (next.has(ref)) {
        next.delete(ref)
      } else {
        next.add(ref)
      }

      return next
    })
  }

  return (
    <>
      {groups.map((group) => (
        <section key={group.key} aria-label={group.label}>
          <div className="border-border bg-surface/95 sticky top-0 z-20 flex items-baseline justify-between gap-3 border-y px-4 py-2 backdrop-blur-sm sm:px-6 lg:top-[var(--desk-sticky-offset)]">
            <Text as="p" tone="caption" decoration="uppercase" className="text-text-muted">
              {group.label}
            </Text>
            <div className="flex items-baseline gap-2">
              <Text as="span" tone="caption" className="text-text-faint hidden sm:inline">
                {t('entry.register.count', { count: group.count })}
              </Text>
              <Text as="span" tone="caption" className="text-text-faint">
                {t('entry.register.net')}
              </Text>
              <Text
                as="span"
                tone="figure"
                className={cn('text-sm', group.total < 0n ? 'text-text' : 'text-success')}
              >
                {formatMoney(group.total.toString(), scale.units).toDisplay()}
              </Text>
            </div>
          </div>
          <ul className="stagger grid gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-3">
            {group.rows.map((row) => {
              const entry = byRef.get(row.ref)
              const lines = entry === undefined ? [] : entryLines(entry, accounts, scale)
              const expandable = lines.length > 1
              const shown = open.has(row.ref)
              const counterparty = row.counterparty
              const path =
                counterparty === ''
                  ? row.account
                  : `${row.outgoing ? row.account : counterparty} → ${
                      row.outgoing ? counterparty : row.account
                    }`

              return (
                <li
                  key={row.ref}
                  className="border-border bg-surface-raised/35 hover:border-border-strong hover:bg-surface-raised/55 flex flex-col rounded-lg border transition-colors"
                >
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <Link {...deeplink.entry(row.ref)} className="min-w-0 flex-1 space-y-1.5">
                        <span className="text-text flex items-start gap-1.5">
                          <Icon
                            as={kindIcon(row.kind)}
                            size="xs"
                            variant="muted"
                            className="mt-0.5"
                          />
                          <span className="line-clamp-2 text-sm leading-snug font-medium">
                            {row.title}
                          </span>
                        </span>
                        <span className="text-text-faint flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.6875rem]">
                          <Time dateTime={row.iso} title={row.iso}>
                            {row.day}
                          </Time>
                          <span aria-hidden="true">·</span>
                          <span className="min-w-0 truncate">{path}</span>
                        </span>
                      </Link>
                      <EntryAmount row={row} className="shrink-0 text-right" />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.category === '' ? null : (
                        <span className="bg-surface-raised text-text-muted inline-block max-w-full truncate rounded-md px-2 py-0.5 text-[0.6875rem]">
                          {row.category}
                        </span>
                      )}
                      {row.source === 'manual' ? null : (
                        <EntrySource source={row.source} showLabel />
                      )}
                      {row.isReconciled ? (
                        <span className="text-success inline-flex shrink-0 items-center gap-0.5">
                          <ReconciledMark />
                          <span>{t('entry.detail.reconciled')}</span>
                        </span>
                      ) : null}
                      {expandable ? (
                        <button
                          type="button"
                          aria-expanded={shown}
                          aria-label={
                            shown
                              ? t('entry.register.hideLines')
                              : t('entry.register.showLines', { count: lines.length })
                          }
                          title={
                            shown
                              ? t('entry.register.hideLines')
                              : t('entry.register.showLines', { count: lines.length })
                          }
                          onClick={() => {
                            toggle(row.ref)
                          }}
                          className="text-text-faint hover:text-text focus-visible:ring-accent ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.6875rem] transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        >
                          {shown
                            ? t('entry.register.hideLines')
                            : t('entry.register.splitInto', { count: lines.length })}
                          <ChevronDown
                            className={cn('size-3 transition-transform', !shown && '-rotate-90')}
                            aria-hidden="true"
                            strokeWidth={2}
                          />
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {shown ? (
                    <div className="border-border/70 border-t px-4 pb-2">
                      <EntrySplitLines lines={lines} />
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}
