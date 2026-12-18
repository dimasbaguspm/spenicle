import { useNavigate, useParams } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Account } from '@/shared/api/types'
import {
  AppearanceField,
  appearanceMetadata,
  parseAppearance,
  type AppearanceValue,
} from '@/features/appearance'
import { useAccountEditCopy } from '../copy'
import { accountKindLabel } from '@/shared/lib/account'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form, TextField } from '@/shared/ui/primitives/form'
import { useAccounts, usePatchAccount } from '../queries'

type AccountEditValues = {
  name: string
}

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
  const [appearance, setAppearance] = useState<AppearanceValue>(() =>
    parseAppearance(account.metadata),
  )

  return (
    <Panel>
      <PanelBody>
        <PanelHead eyebrow={accountKindLabel(account.kind, t)} />
        <Form<AccountEditValues>
          className="mt-4"
          defaultValues={{ name: account.name }}
          submitLabel={t('common.save')}
          onCancel={() => void navigate({ to: detailTo, params: { ref: accountRef } })}
          onSubmit={(next) => {
            patch.mutate(
              {
                ref: accountRef,
                body: { name: next.name, metadata: appearanceMetadata(appearance) },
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
