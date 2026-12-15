import { useNavigate } from '@tanstack/react-router'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useState } from 'react'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form } from '@/components/primitives/form'
import { useMeta } from '@/hooks/queries/use-meta'
import { useCreatePayee } from '@/hooks/queries/use-payees'
import {
  AppearanceField,
  PayeeFields,
  appearanceMetadata,
  emptyAppearance,
  emptyPayeeForm,
  useNewPayeeCopy,
  payeeBody,
  payeeResolver,
  type AppearanceValue,
  type PayeeFormValues,
} from '@/modules'

export function NewPayeePage() {
  const optionalError = useOptionalApiError()
  const copy = useNewPayeeCopy()
  const navigate = useNavigate()
  const meta = useMeta()
  const create = useCreatePayee()
  const [appearance, setAppearance] = useState<AppearanceValue>(emptyAppearance)

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow="Payee" />
          <Form<PayeeFormValues>
            className="mt-4"
            defaultValues={emptyPayeeForm}
            resolver={payeeResolver}
            submitLabel="Create payee"
            onCancel={() => void navigate({ to: '/manage/payees' })}
            onSubmit={(values) => {
              create.mutate(
                { ...payeeBody(values), metadata: appearanceMetadata(appearance) },
                {
                  onSuccess: (created) => {
                    void navigate({ to: '/manage/payees/$ref', params: { ref: created.ref } })
                  },
                },
              )
            }}
          >
            {(form) => (
              <>
                <PayeeFields accounts={meta.data?.accounts ?? []} emptyLabel="No default" />
                <AppearanceField
                  value={appearance}
                  onChange={setAppearance}
                  name={form.watch('name') ?? ''}
                  entity="payee"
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
