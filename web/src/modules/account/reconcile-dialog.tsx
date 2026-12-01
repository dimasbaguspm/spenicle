import { Button } from '@/components/primitives/button'
import { Dialog } from '@/components/primitives/dialog'
import { Facts, Fact } from '@/components/primitives/facts'
import { Text } from '@/components/primitives/text'
import { formatMoney, type MoneyScale } from '@/lib/money'
import { absent } from '@/lib/text'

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
  const rows = count === 1 ? 'row' : 'rows'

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
        ask === true ? `Tick ${String(count)} ${rows} off?` : `Untick ${String(count)} ${rows}?`
      }
      description={
        ask === true
          ? 'These rows have been matched against the statement. The money does not move: not one posting changes.'
          : 'These rows go back into the audit queue. The money does not move: not one posting changes.'
      }
      footer={
        <Button
          tone={ask === true ? 'primary' : 'quiet'}
          size="sm"
          loading={pending}
          onClick={onConfirm}
        >
          {ask === true ? `Tick ${String(count)} off` : 'Untick'}
        </Button>
      }
    >
      <Facts className="border-border divide-border grid divide-y">
        <Fact label="Reconciled" layout="inline" className="py-2">
          <span className="text-right">
            <Text as="span" tone="figure" className="text-text-muted text-xs">
              {formatMoney(reconciledBefore.toString(), scale.units).toDisplay()}
            </Text>
            <span className="text-text-faint px-2 text-xs">to</span>
            <Text as="span" tone="figure" className="text-success text-sm">
              {formatMoney(reconciledAfter.toString(), scale.units).toDisplay()}
            </Text>
          </span>
        </Fact>
        <Fact label="Book" layout="inline" className="py-2">
          <Text as="span" tone="figure" className="text-text-muted text-xs">
            {book === '' ? absent : book}
            <span className="text-text-faint pl-2">unchanged</span>
          </Text>
        </Fact>
      </Facts>
    </Dialog>
  )
}
