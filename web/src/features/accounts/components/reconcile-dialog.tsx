import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { Text } from '@/shared/ui/primitives/text'
import { useBalanceVisibility } from '@/app/providers'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'

/**
 * Reconciling is a bookkeeping mark, never a movement: the dialog says so in the same breath as the
 * two figures, because the one fear a person has here is that ticking a row changes their money.
 */
export function ReconcileDialog({
  ask,
  count,
  scale,
  reconciledBefore,
  reconciledAfter,
  book,
  pending,
  onConfirm,
  onClose,
}: {
  /** `true` ticks the selection off against a statement, `false` puts it back in the queue */
  ask: boolean | undefined
  count: number
  scale: MoneyScale
  reconciledBefore: bigint
  reconciledAfter: bigint
  /** the account's own balance: reconciling never moves it */
  book: string
  pending: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { hidden } = useBalanceVisibility()

  return (
    <Dialog
      open={ask !== undefined}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
      trigger={<span className="hidden" />}
      title={
        ask === true
          ? t('account.reconcile.tickTitle', { count })
          : t('account.reconcile.untickTitle', { count })
      }
      description={
        ask === true ? t('account.reconcile.tickBody') : t('account.reconcile.untickBody')
      }
      footer={
        <Button
          tone={ask === true ? 'primary' : 'quiet'}
          size="sm"
          loading={pending}
          onClick={onConfirm}
        >
          {ask === true
            ? t('account.reconcile.tickSubmit', { count })
            : t('account.reconcile.untickSubmit')}
        </Button>
      }
    >
      <Facts className="border-border divide-border grid divide-y">
        <Fact label={t('account.reconcile.reconciled')} layout="inline" className="py-2">
          <span className="text-right">
            <Text as="span" tone="figure" className="text-text-muted text-xs">
              <BalanceValue
                value={formatMoney(reconciledBefore.toString(), scale.units).toDisplay()}
                hidden={hidden}
              />
            </Text>
            <span className="text-text-faint px-2 text-xs">{t('common.rangeSeparator')}</span>
            <Text as="span" tone="figure" className="text-success text-sm">
              <BalanceValue
                value={formatMoney(reconciledAfter.toString(), scale.units).toDisplay()}
                hidden={hidden}
              />
            </Text>
          </span>
        </Fact>
        <Fact label={t('account.reconcile.book')} layout="inline" className="py-2">
          <Text as="span" tone="figure" className="text-text-muted text-xs">
            {book === '' ? absent : <BalanceValue value={book} hidden={hidden} />}
            <span className="text-text-faint pl-2">{t('account.reconcile.unchanged')}</span>
          </Text>
        </Fact>
      </Facts>
    </Dialog>
  )
}
