import { Link, useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'

import { Button } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useAccounts } from '@/features/accounts'
import { useBudgets } from '@/features/budgets'
import { useCaptures } from '@/features/captures'
import { useExports } from '@/features/exports'
import { usePayees } from '@/features/payees'
import { useRecurring } from '@/features/recurring'
import { useSettings, SettingsFacts } from '@/features/settings'
import { useAuth } from '@/app/providers'
import { accountScope } from '@/shared/lib/account'
import { useManageCopy } from '../copy'
import { manageGroups } from '../model/groups'

/**
 * The home for everything that is set up once and reused. Six short groups keep the index calm:
 * money basics, routine helpers, the inbox and files, access, this device and the instance itself.
 */
export function ManagePage() {
  const { t } = useTranslation()
  const copy = useManageCopy()
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const settings = useSettings()
  const accounts = useAccounts({ limit: 200 })
  const payees = usePayees({ limit: 200 })
  const captures = useCaptures({ status: 'pending', limit: 50 })
  const recurring = useRecurring({ limit: 200 })
  const exports = useExports({ limit: 50 })
  const budgets = useBudgets()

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
    '/manage/budgets': budgets.isSuccess ? String(budgets.data.budgets.length) : '',
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel className="divide-border divide-y">
        <SettingsFacts settings={settings.data} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        {manageGroups.map((group) => (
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

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('shell.session')}
            </Text>
            <Text as="p" tone="muted" className="text-sm">
              {t('shell.signOutBody')}
            </Text>
          </div>
          <Button
            tone="danger"
            size="sm"
            onClick={() => {
              void signOut().finally(() => {
                void navigate({ to: '/' })
              })
            }}
          >
            {t('shell.signOut')}
          </Button>
        </div>
      </Panel>
    </div>
  )
}
