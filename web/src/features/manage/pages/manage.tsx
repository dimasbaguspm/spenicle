import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  Coins,
  FileDown,
  FileUp,
  Inbox,
  KeyRound,
  ListChecks,
  Mail,
  Repeat,
  Tags,
  Users,
  Wallet,
} from 'lucide-react'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useAccounts } from '@/features/accounts'
import { useCaptures } from '@/features/captures'
import { useExports } from '@/features/exports'
import { usePayees } from '@/features/payees'
import { useRecurring } from '@/features/recurring'
import { accountScope } from '@/shared/lib/account'
import { useManageCopy } from '../copy'

const groups = [
  {
    key: 'money',
    labelKey: 'manage.groups.money',
    items: [
      {
        to: '/manage/accounts',
        labelKey: 'manage.items.accounts',
        captionKey: 'manage.items.accountsCaption',
        Icon: Wallet,
      },
      {
        to: '/manage/categories',
        labelKey: 'manage.items.categories',
        captionKey: 'manage.items.categoriesCaption',
        Icon: Tags,
      },
      {
        to: '/manage/payees',
        labelKey: 'manage.items.payees',
        captionKey: 'manage.items.payeesCaption',
        Icon: Users,
      },
      {
        to: '/manage/rates',
        labelKey: 'manage.items.rates',
        captionKey: 'manage.items.ratesCaption',
        Icon: Coins,
      },
    ],
  },
  {
    key: 'routine',
    labelKey: 'manage.groups.routine',
    items: [
      {
        to: '/manage/recurring',
        labelKey: 'manage.items.recurring',
        captionKey: 'manage.items.recurringCaption',
        Icon: Repeat,
      },
      {
        to: '/manage/rules',
        labelKey: 'manage.items.rules',
        captionKey: 'manage.items.rulesCaption',
        Icon: ListChecks,
      },
    ],
  },
  {
    key: 'inbox',
    labelKey: 'manage.groups.inbox',
    items: [
      {
        to: '/manage/captures',
        labelKey: 'manage.items.captures',
        captionKey: 'manage.items.capturesCaption',
        Icon: Inbox,
      },
      {
        to: '/manage/mail',
        labelKey: 'manage.items.mail',
        captionKey: 'manage.items.mailCaption',
        Icon: Mail,
      },
      {
        to: '/manage/imports',
        labelKey: 'manage.items.imports',
        captionKey: 'manage.items.importsCaption',
        Icon: FileUp,
      },
      {
        to: '/manage/exports',
        labelKey: 'manage.items.exports',
        captionKey: 'manage.items.exportsCaption',
        Icon: FileDown,
      },
    ],
  },
  {
    key: 'security',
    labelKey: 'manage.groups.security',
    items: [
      {
        to: '/manage/access',
        labelKey: 'manage.items.access',
        captionKey: 'manage.items.accessCaption',
        Icon: KeyRound,
      },
    ],
  },
] as const

/**
 * The home for everything that is set up once and reused. Four short groups keep the index calm:
 * money basics, routine helpers, the inbox and files, and access.
 */
export function ManagePage() {
  const { t } = useTranslation()
  const copy = useManageCopy()
  const accounts = useAccounts({ limit: 200 })
  const payees = usePayees({ limit: 200 })
  const captures = useCaptures({ status: 'pending', limit: 50 })
  const recurring = useRecurring({ limit: 200 })
  const exports = useExports({ limit: 50 })

  const held = accounts.data?.accounts ?? []
  const money = held.filter((account) => accountScope(account.kind) === 'money').length
  const categories = held.length - money

  const counts: Record<string, string> = {
    '/manage/accounts': accounts.isSuccess ? String(money) : '',
    '/manage/categories': accounts.isSuccess ? String(categories) : '',
    '/manage/payees': payees.isSuccess ? String(payees.data.payees.length) : '',
    '/manage/recurring': recurring.isSuccess ? String(recurring.data.recurring.length) : '',
    '/manage/captures': captures.isSuccess ? String(captures.data.captures.length) : '',
    '/manage/exports': exports.isSuccess ? String(exports.data.exports.length) : '',
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((group) => (
          <Panel key={group.key} className="flex flex-col overflow-hidden">
            <div className="px-5 py-4 sm:px-6">
              <Text as="h2" tone="title" className="text-base sm:text-lg">
                {t(group.labelKey)}
              </Text>
            </div>

            <div className="border-border divide-border divide-y border-t">
              {group.items.map((item) => {
                const count = counts[item.to] ?? ''

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group hover:bg-surface-raised/50 flex items-center gap-3 px-5 py-3.5 transition-colors sm:px-6"
                  >
                    <span className="border-border/70 bg-surface-raised/40 text-text-muted group-hover:text-accent flex size-8 shrink-0 items-center justify-center rounded-md border transition-colors">
                      <item.Icon className="size-4" aria-hidden="true" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <Text as="span" tone="body" className="block">
                        {t(item.labelKey)}
                      </Text>
                      <Text as="span" tone="caption" className="text-text-faint block">
                        {t(item.captionKey)}
                      </Text>
                    </span>
                    {count === '' ? null : (
                      <span className="border-border/60 bg-surface-raised/70 text-text-muted shrink-0 rounded-full border px-2 py-0.5 font-mono text-[0.6875rem] tabular-nums">
                        {count}
                      </span>
                    )}
                    <ArrowRight
                      className="text-text-faint group-hover:text-accent size-3.5 shrink-0 transition-colors"
                      aria-hidden="true"
                      strokeWidth={2}
                    />
                  </Link>
                )
              })}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  )
}
