import { useNavigate, useParams } from '@tanstack/react-router'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form } from '@/components/primitives/form'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePatchPayee, usePayees } from '@/hooks/queries/use-payees'
import {
  PayeeFields,
  payeeBody,
  usePayeeEditCopy,
  payeeResolver,
  type PayeeFormValues,
} from '@/modules'

export function PayeeEditPage() {
  const optionalError = useOptionalApiError()
  const { ref } = useParams({ from: '/manage/payees/$ref/edit' })
  const navigate = useNavigate()
  const meta = useMeta()
  const held = usePayees({ refs: ref, limit: 1 })
  const patch = usePatchPayee()

  const { t } = useTranslation()
  const payee = held.data?.payees[0]
  const copy = usePayeeEditCopy(payee?.name ?? t('payee.list.singular'), ref)
  const values = useMemo(
    () =>
      payee === undefined
        ? undefined
        : {
            name: payee.name,
            accountRef: payee.default_account_ref ?? '',
            categoryRef: payee.default_category_ref ?? '',
            latE6: payee.lat_e6,
            lngE6: payee.lng_e6,
          },
    [payee],
  )

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {values === undefined ? null : (
        <Panel>
          <PanelBody>
            <PanelHead eyebrow="Payee" />
            <Form<PayeeFormValues>
              className="mt-4"
              defaultValues={values}
              resolver={payeeResolver}
              submitLabel="Save payee"
              onCancel={() => void navigate({ to: '/manage/payees/$ref', params: { ref } })}
              onSubmit={(next) => {
                patch.mutate(
                  { ref, body: payeeBody(next, payee) },
                  {
                    onSuccess: () => {
                      void navigate({ to: '/manage/payees/$ref', params: { ref } })
                    },
                  },
                )
              }}
            >
              {() => (
                <PayeeFields accounts={meta.data?.accounts ?? []} emptyLabel="Leave unchanged" />
              )}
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
