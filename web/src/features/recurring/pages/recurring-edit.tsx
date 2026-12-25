import { useNavigate, useParams } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Anchor } from '@/shared/ui/primitives/anchor'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePatchRecurring, useRecurring } from '../queries'
import { useMoney } from '@/shared/hooks/use-money'
import { absent } from '@/shared/lib/text'
import { deeplink } from '@/shared/lib/deeplink'
import { scaleForCurrency } from '@/shared/lib/money'
import { RecurringFields } from '../components/rule-form'
import { recurringPatch, recurringResolver, recurringValues } from '../model/form'
import { recurringRow } from '../model/row'
import { useEditRecurringCopy } from '../copy'

/**
 * The schedule, corrected. Payee, account and category are immutable on the API, so the page
 * names them as context and only edits the cost and timing that actually save.
 */
export function EditRecurringPage() {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const apiError = useOptionalApiError()
  const { ref } = useParams({ from: '/manage/recurring/$ref/edit' })
  const navigate = useNavigate()
  const meta = useMeta()
  const money = useMoney()
  const patch = usePatchRecurring()
  const held = useRecurring({ refs: ref, limit: 1 })
  const [invalid, setInvalid] = useState(false)

  const rule = held.data?.recurring[0]
  const ruleScale = rule === undefined ? money.scale : scaleForCurrency(rule.currency, money.scale)
  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []
  const row = rule === undefined ? undefined : recurringRow(rule, payees, accounts, money.scale, t)
  const copy = useEditRecurringCopy(row?.title ?? t('recurring.rule'), ref)
  const category = accounts.find((account) => account.ref === rule?.category_ref)
  const income = category?.kind === 'income'
  const account = accounts.find((item) => item.ref === rule?.account_ref)
  const payee = payees.find((item) => item.ref === rule?.payee_ref)

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          {rule === undefined ? (
            <Text as="p" tone="muted">
              {held.isPending
                ? t('account.balances.loading')
                : (apiError(held.error) ?? t('recurring.detail.missing'))}
            </Text>
          ) : (
            <>
              <div className="border-border bg-surface-sunken/30 mb-5 space-y-3 rounded-lg border p-4">
                <Text as="p" tone="section">
                  {t('recurring.form.editIdentityTitle')}
                </Text>
                <div className="grid gap-3 text-sm sm:grid-cols-3">
                  <div className="min-w-0 space-y-0.5">
                    <Text as="p" tone="caption" className="text-text-faint">
                      {income ? t('recurring.detail.receivedFrom') : t('recurring.detail.paidTo')}
                    </Text>
                    <Text as="p" tone="body" className="truncate">
                      {payee === undefined ? (
                        t('recurring.form.nobody')
                      ) : (
                        <Anchor {...deeplink.payee(payee.ref)}>{payee.name}</Anchor>
                      )}
                    </Text>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <Text as="p" tone="caption" className="text-text-faint">
                      {income ? t('recurring.detail.paidInto') : t('recurring.detail.paidFrom')}
                    </Text>
                    <Text as="p" tone="body" className="truncate">
                      {account === undefined ? (
                        absent
                      ) : (
                        <Anchor {...deeplink.account(account.ref)}>{account.name}</Anchor>
                      )}
                    </Text>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <Text as="p" tone="caption" className="text-text-faint">
                      {t('recurring.detail.category')}
                    </Text>
                    <Text as="p" tone="body" className="truncate">
                      {category === undefined ? (
                        t('recurring.detail.uncategorised')
                      ) : (
                        <Anchor {...deeplink.category(category.ref)}>{category.name}</Anchor>
                      )}
                    </Text>
                  </div>
                </div>
                <Text as="p" tone="caption" className="text-text-faint">
                  {t('recurring.form.editIdentityNote')}
                </Text>
              </div>

              <Form
                defaultValues={recurringValues(rule, ruleScale.units)}
                resolver={recurringResolver}
                submitLabel={t('recurring.form.saveChanges')}
                onCancel={() => void navigate({ to: '/manage/recurring/$ref', params: { ref } })}
                onSubmit={(values) => {
                  const body = recurringPatch(values, ruleScale.units)

                  if (body === undefined) {
                    setInvalid(true)
                    return
                  }

                  setInvalid(false)
                  patch.mutate(
                    { ref, body },
                    {
                      onSuccess: async () => {
                        await navigate({ to: '/manage/recurring/$ref', params: { ref } })
                      },
                    },
                  )
                }}
              >
                {() => (
                  <RecurringFields
                    accounts={accounts}
                    payees={payees}
                    scale={money.scale}
                    lockedIdentity
                  />
                )}
              </Form>
            </>
          )}

          {invalid ? (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {t('recurring.form.invalidCost')}
            </Text>
          ) : null}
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
