import { useNavigate, useParams } from '@tanstack/react-router'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/api/types'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form } from '@/components/primitives/form'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePatchPayee, usePayees } from '@/hooks/queries/use-payees'
import {
  AppearanceField,
  PayeeFields,
  appearanceMetadata,
  parseAppearance,
  payeeBody,
  usePayeeEditCopy,
  payeeResolver,
  type AppearanceValue,
  type PayeeFormValues,
} from '@/modules'

export function PayeeEditPage() {
  const { ref } = useParams({ from: '/manage/payees/$ref/edit' })
  const navigate = useNavigate()
  const meta = useMeta()
  const held = usePayees({ refs: ref, limit: 1 })
  const { t } = useTranslation()

  const payee = held.data?.payees[0]
  const copy = usePayeeEditCopy(payee?.name ?? t('payee.list.singular'), ref)

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {payee === undefined ? null : (
        <PayeeEditForm
          key={payee.ref}
          payee={payee}
          accounts={meta.data?.accounts ?? []}
          onDone={() => {
            void navigate({ to: '/manage/payees/$ref', params: { ref } })
          }}
        />
      )}
    </div>
  )
}

function PayeeEditForm({
  payee,
  accounts,
  onDone,
}: {
  payee: Payee
  accounts: readonly Account[]
  onDone: () => void
}) {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const patch = usePatchPayee()
  const [appearance, setAppearance] = useState<AppearanceValue>(() =>
    parseAppearance(payee.metadata),
  )

  return (
    <Panel>
      <PanelBody>
        <PanelHead eyebrow="Payee" />
        <Form<PayeeFormValues>
          className="mt-4"
          defaultValues={{
            name: payee.name,
            accountRef: payee.default_account_ref ?? '',
            categoryRef: payee.default_category_ref ?? '',
            latE6: payee.lat_e6,
            lngE6: payee.lng_e6,
          }}
          resolver={payeeResolver}
          submitLabel={t('common.save')}
          onCancel={onDone}
          onSubmit={(next) => {
            patch.mutate(
              {
                ref: payee.ref,
                body: { ...payeeBody(next, payee), metadata: appearanceMetadata(appearance) },
              },
              { onSuccess: onDone },
            )
          }}
        >
          {(form) => (
            <>
              <PayeeFields accounts={accounts} emptyLabel="Leave unchanged" />
              <AppearanceField
                value={appearance}
                onChange={setAppearance}
                name={form.watch('name') ?? ''}
                entity="payee"
                seed={payee.ref}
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
