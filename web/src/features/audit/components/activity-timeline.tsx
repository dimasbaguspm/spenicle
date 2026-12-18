import { Link } from '@tanstack/react-router'
import {
  Inbox,
  KeyRound,
  Layers,
  Receipt,
  Repeat,
  SlidersHorizontal,
  Tag,
  Wallet,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { cn } from '@/shared/lib/cn'
import { Text } from '@/shared/ui/primitives/text'

import { groupActivityRows, type ActivityRow } from '../model/activity'

const icons = {
  ledger_entry: Receipt,
  account: Wallet,
  payee: Tag,
  categorization_rule: SlidersHorizontal,
  recurring_rule: Repeat,
  capture: Inbox,
  api_token: KeyRound,
} as const

function KindIcon({ kind }: { kind: string }) {
  const Icon = icons[kind as keyof typeof icons] ?? Layers

  return <Icon className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
}

function RefLink({ row }: { row: ActivityRow }) {
  const { t } = useTranslation()

  if (row.to !== undefined && row.targetRef !== undefined) {
    return (
      <Link
        to={row.to}
        params={{ ref: row.targetRef }}
        className="border-border text-text-muted hover:border-accent hover:text-accent inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[0.6875rem] transition-colors"
        aria-label={t('settings.activity.openItem', { entity: row.entity })}
      >
        {row.targetRef.slice(0, 8)}
      </Link>
    )
  }

  if (row.plainTo !== undefined) {
    return (
      <Link
        to={row.plainTo}
        className="border-border text-text-muted hover:border-accent hover:text-accent inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] transition-colors"
      >
        {t('settings.activity.openPage')}
      </Link>
    )
  }

  return null
}

/**
 * The journal as a day-grouped timeline: a rail, one dot per change, the entity icon, the
 * sentence, the actor and a short link straight to the row that changed. Grouping can switch to
 * kind or actor without leaving the screen.
 */
export function ActivityTimeline({
  rows,
  group,
}: {
  rows: readonly ActivityRow[]
  group: 'day' | 'kind' | 'actor'
}) {
  const { t } = useTranslation()
  const sections = groupActivityRows(rows, group, ({ key, row }) => {
    if (group === 'day') {
      return formatDate(key, DateFormat.Day)
    }

    return group === 'kind' ? row.entity : row.actor
  })

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {sections.map((section) => (
        <section key={section.key} className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <Text as="h3" tone="section">
              {section.label}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint shrink-0">
              {t('settings.activity.sectionCount', { count: section.rows.length })}
            </Text>
          </div>

          <ol className="space-y-0">
            {section.rows.map((row, index) => (
              <li key={row.ref} className="relative flex gap-3 pb-4 last:pb-0">
                <span className="relative flex w-7 shrink-0 justify-center">
                  {index === section.rows.length - 1 ? null : (
                    <span
                      className="bg-border absolute top-7 bottom-[-1rem] left-1/2 w-px -translate-x-1/2"
                      aria-hidden="true"
                    />
                  )}
                  <span className="border-border bg-surface text-text-muted relative mt-0.5 flex size-7 items-center justify-center rounded-full border">
                    <KindIcon kind={row.rawKind} />
                  </span>
                </span>

                <div
                  className={cn(
                    'min-w-0 flex-1 rounded-lg px-2 py-1.5 transition-colors',
                    'hover:bg-surface-raised/40',
                  )}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <Text as="p" tone="body" className="text-sm">
                      {row.headline}
                    </Text>
                    <Text
                      as="span"
                      tone="figure"
                      className="text-text-faint shrink-0 text-[0.6875rem]"
                    >
                      {row.time}
                    </Text>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="border-border bg-surface-sunken/50 text-text-muted inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem]">
                      {row.actor}
                    </span>
                    <RefLink row={row} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
