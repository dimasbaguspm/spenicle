import { Link } from '@tanstack/react-router'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { useMoneyScale } from '@/app/providers/money-provider'
import { parseMoney } from '@/shared/lib/money'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/primitives/button'
import { Form } from '@/shared/ui/primitives/form'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { formatDate, DateFormat } from '@/shared/lib/date'
import { useCategoryBudget, useCreateBudget, usePatchBudget } from '../queries'
import {
  EditBudgetField,
  budgetEditValues,
  budgetPatchBody,
  editBudgetResolver,
  type EditBudgetFormValues,
} from './budget-fields'

type CategoryBudgetPanelProps = {
  accountRef: string
  accountName: string
  accountKind: string
  accountArchived: boolean
}

/**
 * The monthly limit lives on the category it governs: the category page shows the current
 * month, and lets a person set, change or archive it without leaving the screen.
 */
export function CategoryBudgetPanel({
  accountRef,
  accountName,
  accountKind,
  accountArchived,
}: CategoryBudgetPanelProps) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const money = useMoney()
  const { units } = useMoneyScale()
  const query = useCategoryBudget(accountRef)
  const create = useCreateBudget()
  const patch = usePatchBudget()
  const [editing, setEditing] = useState(false)

  if (accountKind !== 'expense' || accountName === 'Unsorted') {
    return null
  }

  if (query.isPending) {
    return (
      <Panel pad="md">
        <SkeletonRows rows={2} />
      </Panel>
    )
  }

  const budget = query.data
  const live = budget !== undefined && !budget.archived ? budget : undefined
  const editable = live !== undefined || !accountArchived
  const canCreate = budget === undefined || budget.archived
  const error = create.error ?? patch.error

  return (
    <Panel>
      <PanelBody gap="4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <Text as="p" tone="section">
              {t('budget.category.caption')}
            </Text>

            {live === undefined ? (
              <Text as="p" tone="muted">
                {budget?.archived === true
                  ? t('budget.category.archived')
                  : t('budget.category.empty')}
              </Text>
            ) : (
              <>
                <Text
                  as="p"
                  tone="figure"
                  className={cn(
                    'text-xl leading-snug break-words sm:text-2xl',
                    BigInt(live.left_minor) < 0n ? 'text-danger' : 'text-text',
                  )}
                >
                  {t('budget.list.leftOf', {
                    left: money.figure(live.left_minor),
                    budgeted: money.figure(live.budgeted_minor),
                  })}
                </Text>
                <Text as="p" tone="caption" className="text-text-muted">
                  {t('budget.list.spentLine', {
                    spent: money.figure(live.spent_minor),
                    period: formatDate(live.period_from, DateFormat.MonthLong),
                  })}
                </Text>
              </>
            )}
          </div>

          {editing ? null : (
            <div className="flex flex-wrap items-center gap-2">
              {live === undefined ? null : (
                <Link {...deeplink.budget(live.ref)} className="text-accent text-xs underline">
                  {t('budget.category.details')}
                </Link>
              )}
              {canCreate && !accountArchived ? (
                <Button
                  type="button"
                  tone="quiet"
                  size="sm"
                  leadingIcon={Plus}
                  onClick={() => {
                    setEditing(true)
                  }}
                >
                  {t('budget.category.set')}
                </Button>
              ) : null}
              {live === undefined ? null : (
                <>
                  <Button
                    type="button"
                    tone="quiet"
                    size="sm"
                    leadingIcon={Pencil}
                    onClick={() => {
                      setEditing(true)
                    }}
                  >
                    {t('budget.edit')}
                  </Button>
                  <Button
                    type="button"
                    tone="quiet"
                    size="sm"
                    loading={patch.isPending}
                    onClick={() => {
                      patch.mutate({ ref: live.ref, body: { archived: true } })
                    }}
                  >
                    {t('budget.detail.archive')}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        {live === undefined ? null : (
          <div className="flex items-center gap-3">
            <div className="bg-surface-sunken h-2 min-w-0 flex-1 overflow-hidden rounded-full">
              <div
                className={cn(
                  'h-full rounded-full',
                  BigInt(live.left_minor) < 0n ? 'bg-danger' : 'bg-primary',
                )}
                style={{ width: `${String(Math.min(100, Math.max(0, live.pct)))}%` }}
              />
            </div>
            <Text as="span" tone="caption" className="w-12 text-right tabular-nums">
              {live.pct}%
            </Text>
          </div>
        )}

        {editing && editable ? (
          <div className="border-border border-t pt-4">
            <Text as="p" tone="section" className="mb-3">
              {live === undefined
                ? t('budget.category.createTitle')
                : t('budget.category.editTitle')}
            </Text>
            <Form<EditBudgetFormValues>
              defaultValues={live === undefined ? { amount: '' } : budgetEditValues(live, units)}
              resolver={editBudgetResolver}
              submitLabel={
                live === undefined ? t('budget.form.save') : t('budget.form.saveChanges')
              }
              onCancel={() => {
                setEditing(false)
              }}
              onSubmit={(values) => {
                const amountMinor = parseMoney(values.amount, units).toMinor()

                if (live === undefined) {
                  create.mutate(
                    { account_ref: accountRef, amount_minor: amountMinor },
                    {
                      onSuccess: () => {
                        setEditing(false)
                      },
                    },
                  )

                  return
                }

                patch.mutate(
                  { ref: live.ref, body: budgetPatchBody(values, units) },
                  {
                    onSuccess: () => {
                      setEditing(false)
                    },
                  },
                )
              }}
            >
              {() => <EditBudgetField />}
            </Form>
          </div>
        ) : null}

        {error === null ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {apiError(error)}
          </Text>
        )}
      </PanelBody>
    </Panel>
  )
}
