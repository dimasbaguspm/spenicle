import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoneyScale } from '@/app/providers/money-provider'
import { Form } from '@/shared/ui/primitives/form'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useNewBudgetCopy } from '../copy'
import { useCreateBudget } from '../queries'
import {
  BudgetFields,
  budgetCreateBody,
  budgetResolver,
  type BudgetFormValues,
} from '../components/budget-fields'

/** One monthly limit for one expense category. The period is always the calendar month. */
export function NewBudgetPage() {
  const { t } = useTranslation()
  const apiError = useOptionalApiError()
  const copy = useNewBudgetCopy()
  const navigate = useNavigate()
  const meta = useMeta()
  const { units } = useMoneyScale()
  const create = useCreateBudget()

  const accounts = meta.data?.accounts ?? []
  const defaultAccount =
    accounts.find(
      (account) => account.kind === 'expense' && !account.archived && account.name !== 'Unsorted',
    )?.ref ?? ''

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow={t('budget.form.eyebrow')} />

          {meta.isSuccess ? (
            <Form<BudgetFormValues>
              className="mt-4"
              defaultValues={{ accountRef: defaultAccount, amount: '' }}
              resolver={budgetResolver}
              submitLabel={t('budget.form.save')}
              onCancel={() => void navigate({ to: '/manage/budgets' })}
              onSubmit={(values) => {
                create.mutate(budgetCreateBody(values, units), {
                  onSuccess: async (budget) => {
                    await navigate({
                      to: '/manage/budgets/$ref',
                      params: { ref: budget.ref },
                    })
                  },
                })
              }}
            >
              {() => <BudgetFields accounts={accounts} />}
            </Form>
          ) : (
            <Text as="p" tone="muted" className="mt-3">
              {t('credential.loadingCategories')}
            </Text>
          )}

          {create.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {apiError(create.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
