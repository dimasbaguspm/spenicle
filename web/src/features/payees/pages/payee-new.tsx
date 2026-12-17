import { useNavigate } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useState } from 'react'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useMeta } from '@/shared/hooks/use-meta'
import { useCreatePayee } from '../queries'
import {
  AppearanceField,
  appearanceMetadata,
  emptyAppearance,
  type AppearanceValue,
} from '@/features/appearance'
import { PayeeFields } from '../components/payee-fields'
import { emptyPayeeForm, payeeBody, payeeResolver, type PayeeFormValues } from '../model/schema'
import { useNewPayeeCopy } from '../copy'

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
