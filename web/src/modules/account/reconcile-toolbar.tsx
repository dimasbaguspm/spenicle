import { Button } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'
import { ReconcileBox } from '@/components/primitives/reconcile-box'

/**
 * The floating batch bar: how many rows are ticked, and the one decision a selection exists for. It
 * rides above the list because the list is what it acts on.
 */
export function ReconcileToolbar({
  count,
  allSelected,
  onToggleAll,
  onAsk,
}: {
  count: number
  allSelected: boolean
  onToggleAll: () => void
  /** `true` reconciles the selection, `false` puts it back in the queue */
  onAsk: (target: boolean) => void
}) {
  return (
    <div className="border-border-strong bg-surface-raised flex flex-wrap items-center gap-2 rounded-full border px-3 py-1.5 shadow-xl">
      <span className="sm:hidden">
        <ReconcileBox
          reconciled={allSelected}
          label={allSelected ? 'Untick every loaded row' : 'Tick every loaded row'}
          onToggle={onToggleAll}
        />
      </span>
      <Text as="p" tone="caption" className="text-text-muted px-1">
        {`${String(count)} selected`}
      </Text>
      <Button
        tone="quiet"
        size="sm"
        onClick={() => {
          onAsk(true)
        }}
      >
        Reconcile
      </Button>
      <Button
        tone="quiet"
        size="sm"
        onClick={() => {
          onAsk(false)
        }}
      >
        Unreconcile
      </Button>
    </div>
  )
}
