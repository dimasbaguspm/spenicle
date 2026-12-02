import { useNavigate, useParams } from '@tanstack/react-router'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useAccountEditCopy } from '@/modules'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form, TextField } from '@/components/primitives/form'
import { useAccounts, usePatchAccount } from '@/hooks/queries/use-accounts'

type AccountEditValues = {
  name: string
}

type RenameProps = {
  accountRef: string
  listTo: '/manage/accounts' | '/manage/categories'
  detailTo: '/manage/accounts/$ref' | '/manage/categories/$ref'
}

/** An account's name is the field a person owns; its kind and balance are the ledger's. */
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

/** A category is an account, so renaming one is the same form with a different trail home. */
function RenameAccount({ accountRef, listTo, detailTo }: RenameProps) {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const held = useAccounts({ refs: accountRef, limit: 1 })
  const patch = usePatchAccount()

  const account = held.data?.accounts[0]
  const copy = useAccountEditCopy(
    listTo === '/manage/categories' ? 'category' : 'account',
    account?.name ?? '',
    accountRef,
  )
  const values = useMemo(
    () => (account === undefined ? undefined : { name: account.name }),
    [account],
  )

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {values === undefined ? null : (
        <Panel>
          <PanelBody>
            <PanelHead eyebrow={account?.kind ?? t('account.accounts')} />
            <Form<AccountEditValues>
              className="mt-4"
              defaultValues={values}
              submitLabel="Save"
              onCancel={() => void navigate({ to: detailTo, params: { ref: accountRef } })}
              onSubmit={(next) => {
                patch.mutate(
                  { ref: accountRef, body: { name: next.name } },
                  {
                    onSuccess: () => {
                      void navigate({ to: detailTo, params: { ref: accountRef } })
                    },
                  },
                )
              }}
            >
              {() => <TextField<AccountEditValues> name="name" label="Name" />}
            </Form>
            {patch.error === null ? null : (
              <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
                {optionalError(patch.error)}
              </Text>
            )}
          </PanelBody>
        </Panel>
      )}
    </div>
  )
}
