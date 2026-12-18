import { useNavigate } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { invalidFormKey } from '@/shared/lib/form-error'
import { Schema } from 'effect'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Resolver } from 'react-hook-form'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form, SelectField, TextField } from '@/shared/ui/primitives/form'
import { useCreateAccount } from '../queries'
import {
  AppearanceField,
  appearanceMetadata,
  emptyAppearance,
  type AppearanceValue,
} from '@/features/appearance'
import { defaultKind, kindOptions, type AccountScope } from '@/shared/lib/account'
import { useNewAccountCopy } from '../copy'

const AccountForm = Schema.Struct({
  name: Schema.NonEmptyString,
  kind: Schema.NonEmptyString,
})

type AccountFormValues = typeof AccountForm.Type

const resolver: Resolver<AccountFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(AccountForm)(values), errors: {} }
  } catch {
    // the catalog's sentence, not Effect's: a resolver runs outside a component and cannot read `t`
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}

/** An account holds money; a category says what money was for. Both are rows of the same kind. */
export function NewAccountPage() {
  return <ScopeCreate scope="money" />
}

export function NewCategoryPage() {
  return <ScopeCreate scope="category" />
}

function ScopeCreate({ scope }: { scope: AccountScope }) {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const copy = useNewAccountCopy(scope === 'category' ? 'category' : 'account')
  const navigate = useNavigate()
  const create = useCreateAccount()
  const detail = scope === 'category' ? '/manage/categories/$ref' : '/manage/accounts/$ref'
  const [appearance, setAppearance] = useState<AppearanceValue>(emptyAppearance)

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead
            eyebrow={scope === 'category' ? t('account.categories') : t('account.accounts')}
          />
          <Form<AccountFormValues>
            className="mt-4"
            defaultValues={{ name: '', kind: defaultKind(scope) }}
            resolver={resolver}
            submitLabel={copy.submitLabel}
            onCancel={() =>
              void navigate({
                to: scope === 'category' ? '/manage/categories' : '/manage/accounts',
              })
            }
            onSubmit={(next) => {
              create.mutate(
                {
                  name: next.name,
                  kind: next.kind,
                  metadata: appearanceMetadata(appearance),
                },
                {
                  onSuccess: (created) => {
                    void navigate({ to: detail, params: { ref: created.ref } })
                  },
                },
              )
            }}
          >
            {(form) => (
              <>
                <TextField<AccountFormValues>
                  name="name"
                  label={t('account.balances.name')}
                  placeholder={t('account.balances.namePlaceholder')}
                />
                <SelectField<AccountFormValues>
                  name="kind"
                  label={t('account.balances.kind')}
                  options={kindOptions(scope).map((option) => ({
                    value: option.value,
                    label: t(option.key),
                  }))}
                />
                <AppearanceField
                  value={appearance}
                  onChange={setAppearance}
                  name={form.watch('name') ?? ''}
                  entity="account"
                  kind={form.watch('kind')}
                  seed=""
                />
              </>
            )}
          </Form>
          {create.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {optionalError(create.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
