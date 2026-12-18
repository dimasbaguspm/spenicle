import { Link } from '@tanstack/react-router'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Entry } from '@/shared/api/types'
import { Icon } from '@/shared/ui/primitives/icon'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { Time } from '@/shared/ui/primitives/time'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'
import { kindIcon, type AccountIndex } from '@/shared/lib/account'

import { EntryAmount } from './entry-amount'
import { EntrySource } from './entry-source'
import { ReconciledMark } from '@/shared/ui/primitives/reconcile-box'
import { monthGroups } from '../model/month-groups'
import { useLocale } from '@/app/providers'
import { entryLines, entryRow } from '../model/row'

/**
 * The register: one line per entry, in the column order a ledger reads in. The account the money
 * moved through sits under the label, the category sits in a chip, so the two never look alike.
 * A transfer says where the money went instead of inventing a category, and its other leg is
 * never a second row: the entry is one line, whatever the book spends on postings.
 *
 * A split is still one line, and it opens: the row carries the payment, and the lines under it are
 * the categories that payment covered. Collapsed by default, because the register is read as a
 * list of things that happened, not as a statement of every side of every one of them.
 */
export function EntryRegister({
  entries,
  accounts,
  scale,
}: {
  entries: readonly Entry[]
  accounts: AccountIndex
  scale: MoneyScale
  onEditNote?: ((ref: string, note: string) => void) | undefined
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
      <div className="text-text-faint border-border hidden items-center gap-3 border-t py-2.5 pr-4 pl-8 text-[0.5625rem] font-medium tracking-[0.16em] uppercase sm:flex sm:pr-6">
        <span className="w-[5.5rem] shrink-0">{t('entry.register.when')}</span>
        <span className="min-w-0 flex-1">{t('entry.register.what')}</span>
        <span className="w-32 shrink-0">{t('entry.register.category')}</span>
        <span className="w-28 shrink-0 text-right">
          {t('entry.register.amount', { currency: scale.currency })}
        </span>
      </div>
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
          <List variant="divided" className="stagger border-t-0">
            {group.rows.map((row) => {
              const entry = byRef.get(row.ref)
              const lines = entry === undefined ? [] : entryLines(entry, accounts, scale)
              const expandable = lines.length > 1
              const shown = open.has(row.ref)

              return (
                <ListItem key={row.ref}>
                  <div className="relative flex items-stretch">
                    {row.outgoing ? null : (
                      <span
                        aria-hidden="true"
                        className="bg-success/70 absolute inset-y-1.5 left-0 w-[2px] rounded-full"
                      />
                    )}
                    <span className="flex w-8 shrink-0 items-center justify-center">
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
                          className={cn(
                            'hover:bg-surface-raised focus-visible:bg-surface-raised flex size-7 items-center justify-center rounded-md transition-colors',
                            shown ? 'text-text' : 'text-text-faint hover:text-text',
                          )}
                        >
                          <ChevronDown
                            className={cn('size-3.5 transition-transform', !shown && '-rotate-90')}
                            aria-hidden="true"
                            strokeWidth={2}
                          />
                        </button>
                      ) : null}
                    </span>

                    <Link
                      {...deeplink.entry(row.ref)}
                      className="hover:bg-surface-raised/60 focus-visible:bg-surface-raised/60 group grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 pr-4 text-sm transition-colors sm:grid-cols-[5.5rem_minmax(0,1fr)_8rem_7rem] sm:pr-6"
                    >
                      {row.outgoing ? null : (
                        <span
                          aria-hidden="true"
                          className="bg-success/70 absolute inset-y-1.5 left-0 w-[2px] rounded-full"
                        />
                      )}
                      <Text
                        as="span"
                        tone="figure"
                        className="text-text-faint order-3 text-[0.6875rem] leading-4 sm:order-none"
                      >
                        <Time dateTime={row.iso} title={row.iso}>
                          {row.day}
                        </Time>
                      </Text>
                      <span className="order-1 min-w-0 sm:order-none">
                        <span className="text-text flex items-center gap-1.5">
                          <Icon as={kindIcon(row.kind)} size="xs" variant="muted" />
                          <span className="min-w-0 truncate">{row.title}</span>
                        </span>
                        <span className="text-text-faint flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.6875rem]">
                          <span className="min-w-0 truncate">
                            {row.counterparty === '' || row.outgoing
                              ? row.account
                              : row.counterparty}
                          </span>
                          {row.counterparty === '' ? null : (
                            <>
                              <ArrowRight
                                className="size-3 shrink-0"
                                aria-hidden="true"
                                strokeWidth={1.75}
                              />
                              <span className="min-w-0 truncate">
                                {row.outgoing ? row.counterparty : row.account}
                              </span>
                            </>
                          )}
                          {row.category === '' ? null : (
                            <span className="border-border text-text-muted shrink-0 truncate rounded-full border px-1.5 py-0.5 text-[0.625rem] sm:hidden">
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
                        </span>
                      </span>
                      <span className="order-4 hidden min-w-0 sm:order-none sm:block">
                        {row.category === '' ? null : (
                          <span className="bg-surface-raised text-text-muted inline-block max-w-full truncate rounded-md px-2 py-0.5 text-[0.6875rem]">
                            {row.category}
                          </span>
                        )}
                      </span>
                      <EntryAmount row={row} className="order-2 text-right sm:order-none" />
                    </Link>
                  </div>

                  {shown ? (
                    <div className="border-border/70 ml-8 border-l pb-1.5">
                      <Text
                        as="p"
                        className="text-text-faint px-4 pt-1 pb-0.5 text-[0.5625rem] tracking-[0.16em] uppercase"
                      >
                        {t('entry.register.splitInto', { count: lines.length })}
                      </Text>
                      <ul>
                        {lines.map((line) => (
                          <li key={line.ref}>
                            <Link
                              {...deeplink.category(line.ref)}
                              className="hover:bg-surface-raised/60 flex items-center gap-3 py-1.5 pr-4 pl-4 text-[0.8125rem] transition-colors sm:pr-6"
                            >
                              <span className="text-text-muted min-w-0 flex-1 truncate">
                                {line.name}
                              </span>
                              <span className="text-text-faint hidden w-10 shrink-0 text-right text-[0.6875rem] tabular-nums sm:inline">
                                {line.share}%
                              </span>
                              <span
                                className={cn(
                                  'w-28 shrink-0 text-right tabular-nums',
                                  line.outgoing ? 'text-text-muted' : 'text-success',
                                )}
                              >
                                {line.outgoing ? '−' : '+'}
                                {line.amount}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </ListItem>
              )
            })}
          </List>
        </section>
      ))}
    </>
  )
}
