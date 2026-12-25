import { Link, useParams } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Anchor, RefAnchor } from '@/shared/ui/primitives/anchor'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePatchRecurring, useRecurring } from '../queries'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { cn } from '@/shared/lib/cn'
import { formatMoney, scaleForCurrency } from '@/shared/lib/money'
import { deeplink } from '@/shared/lib/deeplink'
import { absent } from '@/shared/lib/text'
import { OccurrenceList } from '../components/occurrence-list'
import { recurringRow } from '../model/row'
import { useRecurringDetailCopy } from '../copy'

/**
 * One rule, whole: the schedule it repeats on, what it pays and from where, and the two things a
 * person does to it — pause it while the world changes, or open the edit page and correct it.
 */
export function RecurringDetailPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const { ref } = useParams({ from: '/manage/recurring/$ref' })
  const meta = useMeta()
  const money = useMoney()
  const patch = usePatchRecurring()
  const held = useRecurring({ refs: ref, limit: 1 })

  const rule = held.data?.recurring[0]
  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []
  const row = rule === undefined ? undefined : recurringRow(rule, payees, accounts, money.scale, t)
  const copy = useRecurringDetailCopy(row?.title ?? t('recurring.rule'))

  const category = accounts.find((account) => account.ref === rule?.category_ref)
  const income = category?.kind === 'income'
  const account = accounts.find((item) => item.ref === rule?.account_ref)
  const payee = payees.find((item) => item.ref === rule?.payee_ref)

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            to="/manage/recurring/$ref/edit"
            params={{ ref }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Pencil className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('recurring.edit')}
          </Link>
        }
      />

      {held.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(held.error)}
        </Text>
      )}

      {held.isPending ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {t('common.loading')}
            </Text>
          </PanelBody>
        </Panel>
      ) : rule === undefined ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {t('credential.noRuleRef')}
            </Text>
          </PanelBody>
        </Panel>
      ) : (
        <>
          <Panel>
            <PanelBody gap="3">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <Text as="p" tone="section">
                  {row?.schedule}
                </Text>
                <Text as="p" tone="figure" className="text-2xl">
                  {row?.amount}
                </Text>
              </div>

              <Facts className="border-border grid gap-y-2 border-t pt-3 text-sm">
                <Fact label={t('recurring.detail.state')} value={row?.state ?? absent} />
                <Fact
                  label={income ? t('recurring.detail.receivedFrom') : t('recurring.detail.paidTo')}
                >
                  {payee === undefined ? (
                    absent
                  ) : (
                    <Anchor {...deeplink.payee(payee.ref)}>{payee.name}</Anchor>
                  )}
                </Fact>
                <Fact
                  label={income ? t('recurring.detail.paidInto') : t('recurring.detail.paidFrom')}
                >
                  {account === undefined ? (
                    absent
                  ) : (
                    <Anchor {...deeplink.account(account.ref)}>{account.name}</Anchor>
                  )}
                </Fact>
                <Fact label={t('recurring.detail.category')}>
                  {category === undefined ? (
                    t('recurring.detail.uncategorised')
                  ) : (
                    <Anchor {...deeplink.category(category.ref)}>{category.name}</Anchor>
                  )}
                </Fact>
                <Fact label={t('recurring.detail.nextDue')} value={rule.next_due_on} />
                <Fact
                  label={t('recurring.detail.occurrences')}
                  value={
                    rule.occurrences > 0
                      ? `${String(rule.occurrences_done)} of ${String(rule.occurrences)}`
                      : t('recurring.detail.everyTime')
                  }
                />
                {rule.total_minor === undefined ? null : (
                  <Fact
                    label={t('recurring.detail.total')}
                    value={formatMoney(
                      rule.total_minor,
                      scaleForCurrency(rule.currency, money.scale).units,
                    ).toDisplay(rule.currency)}
                  />
                )}
                <Fact label={t('recurring.detail.endsOn')} value={rule.ends_on ?? absent} />
                <Fact label={t('recurring.detail.ref')} mono>
                  <RefAnchor to="/manage/recurring/$ref" value={rule.ref} />
                </Fact>
              </Facts>

              <OccurrenceList cadence={rule.cadence} first={rule.next_due_on} count={6} />

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  tone="quiet"
                  size="sm"
                  loading={patch.isPending}
                  onClick={() => {
                    patch.mutate({
                      ref,
                      body: { state: row?.running === true ? 'paused' : 'active' },
                    })
                  }}
                >
                  {row?.running === true
                    ? t('recurring.detail.pause')
                    : t('recurring.detail.resume')}
                </Button>
              </div>

              {patch.error === null ? null : (
                <Text as="p" tone="caption" className="text-danger" role="alert">
                  {apiError(patch.error)}
                </Text>
              )}
            </PanelBody>
          </Panel>
        </>
      )}
    </div>
  )
}
