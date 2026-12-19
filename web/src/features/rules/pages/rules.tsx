import { Link } from '@tanstack/react-router'
import { FlaskConical, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Account, Suggestion } from '@/shared/api/types'
import { Anchor, RefAnchor } from '@/shared/ui/primitives/anchor'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Field } from '@/shared/ui/primitives/field'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { useRules, useSuggestion } from '../queries'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { isCategoryKind } from '@/shared/lib/account'
import { RuleList } from '../components/rule-list'
import { ruleRow } from '../model/row'
import { useRulesCopy } from '../copy'

/**
 * What the ledger pre-fills, and why. The list is a list: creating, correcting and archiving a rule
 * each have a page, and the playground — the same question the entry form asks — opens over it.
 */
export function RulesPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useRulesCopy()
  const rules = useRules({ limit: 200, include_archived: 'true' })
  const meta = useMeta()

  const accounts = meta.data?.accounts ?? []
  const rows = (rules.data?.rules ?? []).map((rule) => ruleRow(rule, accounts, t))

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <div className="flex items-center gap-2">
            <Playground accounts={accounts} />
            <Link
              to="/manage/rules/new"
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('rule.detail.newLabel')}
            </Link>
          </div>
        }
      />

      {rules.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(rules.error)}
        </Text>
      )}

      {rows.length === 0 ? (
        <Panel gap="3" pad="md">
          {rules.isPending ? (
            <SkeletonRows rows={3} />
          ) : (
            <Text as="p" tone="muted">
              {t('rule.list.empty')}
            </Text>
          )}
          {rules.isPending ? null : (
            <Link
              to="/manage/rules/new"
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('rule.detail.newLabel')}
            </Link>
          )}
        </Panel>
      ) : (
        <Panel>
          <RuleList rows={rows} />
        </Panel>
      )}
    </div>
  )
}

/** The suggest endpoint, out loud: a line in, the category and the reason it got, nothing written. */
function Playground({ accounts }: { accounts: readonly Account[] }) {
  const { t } = useTranslation()

  return (
    <Dialog
      title={t('rule.playground.title')}
      description={t('rule.playground.description')}
      trigger={
        <button type="button" className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
          <FlaskConical className="size-3.5" aria-hidden="true" strokeWidth={2} />
          {t('rule.playground.trigger')}
        </button>
      }
    >
      <PlaygroundBody accounts={accounts} />
    </Dialog>
  )
}

function PlaygroundBody({ accounts }: { accounts: readonly Account[] }) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const [text, setText] = useState('')
  const answer = useSuggestion(text.trim() === '' ? {} : { text: text.trim() })

  return (
    <div className="space-y-3">
      <Field label={t('rule.playground.line')}>
        <TextInput
          name="suggest-text"
          placeholder={t('rule.playground.placeholder')}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
          }}
        />
      </Field>

      {answer.data === undefined ? (
        <Text as="p" tone="muted">
          {answer.error === null ? t('rule.playground.typeALine') : apiError(answer.error)}
        </Text>
      ) : (
        <PlaygroundAnswer answer={answer.data} accounts={accounts} />
      )}
    </div>
  )
}

function PlaygroundAnswer({
  answer,
  accounts,
}: {
  answer: Suggestion
  accounts: readonly Account[]
}) {
  const { t } = useTranslation()
  const account = accounts.find((row) => row.ref === answer.account_ref)
  const accountName = account?.name ?? answer.account_name ?? ''

  return (
    <div className="border-border space-y-1 rounded-md border p-4">
      <Text as="p" tone="body">
        {account === undefined ? (
          answer.account_ref === undefined ? (
            accountName
          ) : (
            <Anchor {...deeplink.account(answer.account_ref)}>{accountName}</Anchor>
          )
        ) : (
          <Anchor
            {...(isCategoryKind(account.kind)
              ? deeplink.category(account.ref)
              : deeplink.account(account.ref))}
          >
            {account.name}
          </Anchor>
        )}
      </Text>
      <Text as="p" tone="caption">
        {answer.why}
      </Text>
      <Text as="p" tone="caption" className="text-text-faint">
        {answer.tier === 'none'
          ? t('rule.playground.nothingMatched')
          : answer.tier === 'payee_default'
            ? t('rule.playground.tierPayee')
            : answer.tier === 'rule_exact'
              ? t('rule.playground.tierRuleExact')
              : answer.tier === 'rule_contains'
                ? t('rule.playground.tierRuleContains')
                : answer.tier}
        {answer.rule_ref === undefined ? null : (
          <>
            {t('rule.playground.rule')}{' '}
            <RefAnchor to="/manage/rules/$ref" value={answer.rule_ref} />
          </>
        )}
      </Text>
    </div>
  )
}
