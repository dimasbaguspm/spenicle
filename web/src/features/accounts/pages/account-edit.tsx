import { useNavigate, useParams } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Account, AccountPatch } from '@/shared/api/types'
import {
  AppearanceField,
  appearanceMetadata,
  parseAppearance,
  type AppearanceValue,
} from '@/features/appearance'
import { useAccountEditCopy } from '../copy'
import { accountKindLabel } from '@/shared/lib/account'
import { formatMoney, parseMoney } from '@/shared/lib/money'
import { useMoney } from '@/shared/hooks/use-money'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DateField, Form, MoneyField, TextField } from '@/shared/ui/primitives/form'
import { useAccounts, usePatchAccount } from '../queries'

type AccountEditValues = {
  name: string
  creditLimit: string
  creditAvailable: string
  creditOnHold: string
  creditUsed: string
  creditStatementBalance: string
  creditStatementOn: string
  creditDueOn: string
}

const optionalMoney = (raw: string, units: number) =>
  raw.trim() === '' ? undefined : parseMoney(raw, units).toMinor()

type RenameProps = {
  accountRef: string
  listTo: '/manage/accounts' | '/manage/categories'
  detailTo: '/manage/accounts/$ref' | '/manage/categories/$ref'
}

/** An account's name, icon and color are what a person owns; its kind and balance are the ledger's. */
export function AccountEditPage() {
  const { ref } = useParams({ from: '/manage/accounts/$ref/edit' })

  return (
    <RenameAccount accountRef={ref} listTo="/manage/accounts" detailTo="/manage/accounts/$ref" />
  )
}

export function CategoryEditPage() {
  const { ref } = useParams({ from: '/manage/categories/$ref/edit' })

  return (
    <RenameAccount
      accountRef={ref}
      listTo="/manage/categories"
      detailTo="/manage/categories/$ref"
    />
  )
}

/** A category is an account, so editing one is the same form with a different trail home. */
function RenameAccount({ accountRef, listTo, detailTo }: RenameProps) {
  const held = useAccounts({ refs: accountRef, limit: 1 })
  const account = held.data?.accounts[0]

  return (
    <div className="space-y-6">
      <EditHeading accountRef={accountRef} listTo={listTo} account={account} />
      {account === undefined ? null : (
        <EditAccountForm
          key={account.ref}
          account={account}
          accountRef={accountRef}
          detailTo={detailTo}
        />
      )}
    </div>
  )
}

function EditHeading({
  accountRef,
  listTo,
  account,
}: {
  accountRef: string
  listTo: '/manage/accounts' | '/manage/categories'
  account: Account | undefined
}) {
  const copy = useAccountEditCopy(
    listTo === '/manage/categories' ? 'category' : 'account',
    account?.name ?? '',
    accountRef,
  )

  return <PageHeader {...copy} />
}

function EditAccountForm({
  account,
  accountRef,
  detailTo,
}: {
  account: Account
  accountRef: string
  detailTo: '/manage/accounts/$ref' | '/manage/categories/$ref'
}) {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const patch = usePatchAccount()
  const { scale } = useMoney()
  const [appearance, setAppearance] = useState<AppearanceValue>(() =>
    parseAppearance(account.metadata),
  )
  const card = account.credit
  const decimal = (minor: string | undefined) =>
    minor === undefined ? '' : formatMoney(minor, scale.units).toDecimal()

  const cardBody = (next: AccountEditValues): NonNullable<AccountPatch['credit']> => {
    const body: NonNullable<AccountPatch['credit']> = {}
    const limit = optionalMoney(next.creditLimit, scale.units)
    const available = optionalMoney(next.creditAvailable, scale.units)
    const onHold = optionalMoney(next.creditOnHold, scale.units)
    const used = optionalMoney(next.creditUsed, scale.units)
    const statement = optionalMoney(next.creditStatementBalance, scale.units)
    if (limit !== undefined) body.limit_minor = limit
    if (available !== undefined) body.available_minor = available
    if (onHold !== undefined) body.on_hold_minor = onHold
    if (used !== undefined) body.used_minor = used
    if (statement !== undefined) body.statement_balance_minor = statement
    if (next.creditStatementOn.trim() !== '') body.statement_on = next.creditStatementOn
    if (next.creditDueOn.trim() !== '') body.due_on = next.creditDueOn

    return body
  }

  return (
    <Panel>
      <PanelBody>
        <PanelHead eyebrow={accountKindLabel(account.kind, t)} />
        <Form<AccountEditValues>
          className="mt-4"
          defaultValues={{
            name: account.name,
            creditLimit: decimal(card?.limit_minor),
            creditAvailable: decimal(card?.available_minor),
            creditOnHold: decimal(card?.on_hold_minor),
            creditUsed: decimal(card?.used_minor),
            creditStatementBalance: decimal(card?.statement_balance_minor),
            creditStatementOn: card?.statement_on ?? '',
            creditDueOn: card?.due_on ?? '',
          }}
          submitLabel={t('common.save')}
          onCancel={() => void navigate({ to: detailTo, params: { ref: accountRef } })}
          onSubmit={(next) => {
            patch.mutate(
              {
                ref: accountRef,
                body: {
                  name: next.name,
                  metadata: appearanceMetadata(appearance),
                  ...(account.kind === 'asset' || account.kind === 'liability'
                    ? { credit: cardBody(next) }
                    : {}),
                },
              },
              {
                onSuccess: () => {
                  void navigate({ to: detailTo, params: { ref: accountRef } })
                },
              },
            )
          }}
        >
          {(form) => (
            <>
              <TextField<AccountEditValues> name="name" label={t('account.balances.name')} />
              <AppearanceField
                value={appearance}
                onChange={setAppearance}
                name={form.watch('name') ?? ''}
                entity="account"
                kind={account.kind}
                seed={account.ref}
              />
              {account.kind !== 'asset' && account.kind !== 'liability' ? null : (
                <div className="border-border/70 space-y-4 border-t pt-4">
                  <Text
                    as="p"
                    tone="caption"
                    className="text-text-faint tracking-[0.16em] uppercase"
                  >
                    {t('account.credit.title')}
                  </Text>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <MoneyField<AccountEditValues>
                      name="creditLimit"
                      label={t('account.credit.limit')}
                      placeholder="0"
                    />
                    <MoneyField<AccountEditValues>
                      name="creditAvailable"
                      label={t('account.credit.available')}
                      placeholder="0"
                    />
                    <MoneyField<AccountEditValues>
                      name="creditOnHold"
                      label={t('account.credit.onHold')}
                      placeholder="0"
                    />
                    <MoneyField<AccountEditValues>
                      name="creditUsed"
                      label={t('account.credit.used')}
                      placeholder="0"
                    />
                    <MoneyField<AccountEditValues>
                      name="creditStatementBalance"
                      label={t('account.credit.statementBalance')}
                      placeholder="0"
                    />
                    <DateField<AccountEditValues>
                      name="creditStatementOn"
                      label={t('account.credit.statementOn')}
                    />
                    <DateField<AccountEditValues>
                      name="creditDueOn"
                      label={t('account.credit.dueOn')}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </Form>
        {patch.error === null ? null : (
          <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
            {optionalError(patch.error)}
          </Text>
        )}
      </PanelBody>
    </Panel>
  )
}
