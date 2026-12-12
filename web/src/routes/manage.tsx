import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useAccounts } from '@/hooks/queries/use-accounts'
import { useCaptures } from '@/hooks/queries/use-captures'
import { useExports } from '@/hooks/queries/use-exports'
import { useMessages } from '@/hooks/queries/use-intake'
import { usePayees } from '@/hooks/queries/use-payees'
import { useRecurring } from '@/hooks/queries/use-recurring'
import { accountScope, useManageCopy } from '@/modules'

/**
 * The parent of everything you keep rather than everything you read. The desk header carries one
 * tab for it, and this page is the index: six children, one line each, in the order a household
 * sets an instance up.
 */
export function ManagePage() {
  const { t } = useTranslation()
  const copy = useManageCopy()
  const accounts = useAccounts({ limit: 200 })
  const payees = usePayees({ limit: 200 })
  const captures = useCaptures({ status: 'pending', limit: 50 })
  const recurring = useRecurring({ limit: 200 })
  const exports = useExports({ limit: 50 })
  const messages = useMessages({ limit: 50 })

  const held = accounts.data?.accounts ?? []
  const money = held.filter((account) => accountScope(account.kind) === 'money').length
  const categories = held.length - money

  const sections = [
    {
      to: '/manage/accounts',
      label: t('account.accounts'),
      caption: t('manage.sections.accountsCaption'),
      count: accounts.isSuccess ? String(money) : '',
    },
    {
      to: '/manage/categories',
      label: t('account.categories'),
      caption: t('manage.sections.categoriesCaption'),
      count: accounts.isSuccess ? String(categories) : '',
    },
    {
      to: '/manage/payees',
      label: t('payee.crumb'),
      caption: t('manage.sections.payeesCaption'),
      count: payees.isSuccess ? String(payees.data.payees.length) : '',
    },
    {
      to: '/manage/recurring',
      label: t('manage.sections.recurring'),
      caption: t('manage.sections.recurringCaption'),
      count: recurring.isSuccess ? String(recurring.data.recurring.length) : '',
    },
    {
      to: '/manage/rules',
      label: t('manage.sections.rules'),
      caption: t('manage.sections.rulesCaption'),
      count: '',
    },
    {
      to: '/manage/captures',
      label: t('capture.captures'),
      caption: t('manage.sections.capturesCaption'),
      count: captures.isSuccess ? String(captures.data.captures.length) : '',
    },
    {
      to: '/manage/messages',
      label: t('message.crumb'),
      caption: t('manage.sections.messagesCaption'),
      count: messages.isSuccess ? String(messages.data.messages.length) : '',
    },
    {
      to: '/manage/imports',
      label: t('manage.sections.imports'),
      caption: t('manage.sections.importsCaption'),
      count: '',
    },
    {
      to: '/manage/exports',
      label: t('manage.sections.exports'),
      caption: t('manage.sections.exportsCaption'),
      count: exports.isSuccess ? String(exports.data.exports.length) : '',
    },
    {
      to: '/manage/access',
      label: t('manage.sections.access'),
      caption: t('manage.sections.accessCaption'),
      count: '',
    },
    {
      to: '/manage/rates',
      label: t('manage.rates'),
      caption: t('manage.sections.ratesCaption'),
      count: '',
    },
  ] as const

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel className="divide-border divide-y">
        {sections.map((section) => (
          <Link
            key={section.to}
            to={section.to}
            className="hover:bg-surface-raised/50 flex items-center gap-4 px-5 py-4 transition-colors sm:px-6"
          >
            <span className="min-w-0 flex-1 space-y-0.5">
              <Text as="span" tone="body" className="block">
                {section.label}
              </Text>
              <Text as="span" tone="caption" className="text-text-faint block">
                {section.caption}
              </Text>
            </span>
            <Text as="span" tone="figure" className="text-text-muted shrink-0 text-xs">
              {section.count}
            </Text>
            <ArrowRight className="text-text-faint size-4 shrink-0" aria-hidden="true" />
          </Link>
        ))}
      </Panel>
    </div>
  )
}
