import { useNavigate, useParams } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePatchRecurring, useRecurring } from '../queries'
import { useMoney } from '@/shared/hooks/use-money'
import {
  RecurringFields,
  recurringPatch,
  recurringResolver,
  recurringValues,
  type RecurringFormValues,
} from '../components/rule-form'
import { useEditRecurringCopy } from '../copy'

/**
 * The schedule, corrected. Payee, account and category are the identity of a rule and the API will
 * not move them, so the fields are still shown — a person editing a schedule wants to see whose it
 * is — and the form says which three cannot change here.
 */
export function EditRecurringPage() {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const apiError = useOptionalApiError()
  const copy = useEditRecurringCopy()
  const { ref } = useParams({ from: '/manage/recurring/$ref/edit' })
  const navigate = useNavigate()
  const meta = useMeta()
  const money = useMoney()
  const patch = usePatchRecurring()
  const held = useRecurring({ refs: ref, limit: 1 })

  const rule = held.data?.recurring[0]
  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow={t('recurring.form.eyebrow')} />

          {rule === undefined ? (
            <Text as="p" tone="muted" className="mt-3">
              {held.isPending
                ? t('account.balances.loading')
                : (apiError(held.error) ?? t('recurring.detail.missing'))}
            </Text>
          ) : (
            <Form<RecurringFormValues>
              className="mt-4"
              defaultValues={recurringValues(rule, money.scale.units)}
              resolver={recurringResolver}
              submitLabel={t('recurring.form.saveChanges')}
              onCancel={() => void navigate({ to: '/manage/recurring/$ref', params: { ref } })}
              onSubmit={(values) => {
                patch.mutate(
                  { ref, body: recurringPatch(values, money.scale.units) },
                  {
                    onSuccess: async () => {
                      await navigate({ to: '/manage/recurring/$ref', params: { ref } })
                    },
                  },
                )
              }}
            >
              {() => (
                <RecurringFields accounts={accounts} payees={payees} units={money.scale.units} />
              )}
            </Form>
          )}

          {patch.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {optionalError(patch.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
