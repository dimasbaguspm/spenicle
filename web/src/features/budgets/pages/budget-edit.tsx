import { useNavigate, useParams } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useMoneyScale } from '@/app/providers/money-provider'
import { Form } from '@/shared/ui/primitives/form'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useEditBudgetCopy } from '../copy'
import { useBudget, usePatchBudget } from '../queries'
import {
  EditBudgetField,
  budgetEditValues,
  budgetPatchBody,
  editBudgetResolver,
  type EditBudgetFormValues,
} from '../components/budget-fields'

/**
 * A new amount for this month and the next ones. The save writes a new version, so the months
 * already finished keep the amount that was in force when they happened.
 */
export function EditBudgetPage() {
  const { t } = useTranslation()
  const apiError = useOptionalApiError()
  const copy = useEditBudgetCopy()
  const { ref } = useParams({ from: '/manage/budgets/$ref/edit' })
  const navigate = useNavigate()
  const { units } = useMoneyScale()
  const detail = useBudget(ref)
  const patch = usePatchBudget()
  const budget = detail.data?.budget

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow={t('budget.form.eyebrowEdit')} />

          {budget === undefined ? (
            <Text as="p" tone="muted" className="mt-3">
              {detail.isPending
                ? t('account.balances.loading')
                : (apiError(detail.error) ?? t('budget.detail.missing'))}
            </Text>
          ) : (
            <Form<EditBudgetFormValues>
              className="mt-4"
              defaultValues={budgetEditValues(budget, units)}
              resolver={editBudgetResolver}
              submitLabel={t('budget.form.saveChanges')}
              onCancel={() => void navigate({ to: '/manage/budgets/$ref', params: { ref } })}
              onSubmit={(values) => {
                patch.mutate(
                  { ref, body: budgetPatchBody(values, units) },
                  {
                    onSuccess: async (updated) => {
                      await navigate({
                        to: '/manage/budgets/$ref',
                        params: { ref: updated.ref },
                      })
                    },
                  },
                )
              }}
            >
              {() => <EditBudgetField />}
            </Form>
          )}

          {patch.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {apiError(patch.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
