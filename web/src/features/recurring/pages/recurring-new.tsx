import { useTranslation } from 'react-i18next'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useCreateRecurring } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { RecurringFields } from '../components/rule-form'
import { recurringBody, recurringResolver } from '../model/form'
import { useNewRecurringCopy } from '../copy'

/**
 * One page for one decision. The date is chosen once and a monthly rule takes its day of the month
 * from it, so the form asks for six things and never for the same thing twice.
 */
export function NewRecurringPage() {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const copy = useNewRecurringCopy()
  const navigate = useNavigate()
  const carried = useSearch({ from: '/manage/recurring/new' })
  const meta = useMeta()
  const money = useMoney()
  const create = useCreateRecurring()
  const [today] = useState(() => formatDate(new Date(), DateFormat.Iso))
  const [invalid, setInvalid] = useState(false)

  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          {meta.isSuccess ? (
            <Form
              defaultValues={{
                payeeRef:
                  carried.payee === undefined || carried.payee === ''
                    ? (payees[0]?.ref ?? '')
                    : carried.payee,
                categoryRef: carried.category ?? '',
                accountRef: carried.account ?? '',
                mode: 'amount',
                amount: carried.amount ?? '',
                total: '',
                times: '',
                cadence: 'monthly',
                nextDueOn: today,
              }}
              resolver={recurringResolver}
              submitLabel={t('recurring.form.save')}
              onCancel={() => void navigate({ to: '/manage/recurring' })}
              onSubmit={(values) => {
                const body = recurringBody(values, money.scale.currency, money.scale.units)

                if (body === undefined) {
                  setInvalid(true)
                  return
                }

                setInvalid(false)
                create.mutate(body, {
                  onSuccess: async (rule) => {
                    await navigate({ to: '/manage/recurring/$ref', params: { ref: rule.ref } })
                  },
                })
              }}
            >
              {() => (
                <RecurringFields accounts={accounts} payees={payees} units={money.scale.units} />
              )}
            </Form>
          ) : (
            <Text as="p" tone="muted">
              {t('credential.loadingPayees')}
            </Text>
          )}

          {invalid ? (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {t('recurring.form.invalidCost')}
            </Text>
          ) : null}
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
