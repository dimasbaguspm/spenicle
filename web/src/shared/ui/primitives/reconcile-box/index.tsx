import { Check } from 'lucide-react'

import { cn } from '@/shared/lib/cn'

/**
 * The tickbox a statement is audited with. The button is the cell, not the box: a 16px target is a
 * miss on a phone, and a cell that swallows its own click never opens the row it sits in.
 */
export function ReconcileBox({
  reconciled,
  onToggle,
  label,
}: {
  reconciled: boolean
  onToggle: () => void
  label?: string | undefined
}) {
  return (
    <button
      type="button"
      aria-pressed={reconciled}
      aria-label={label ?? (reconciled ? 'Untick this row' : 'Tick this row')}
      title={label ?? (reconciled ? 'Untick this row' : 'Tick this row')}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onToggle()
      }}
      className="group flex h-full w-6 shrink-0 items-center justify-start"
    >
      <span
        className={cn(
          'grid size-4 place-items-center rounded border transition-colors',
          reconciled
            ? 'border-success text-success'
            : 'border-border group-hover:border-accent text-transparent',
        )}
      >
        <Check className="size-3" aria-hidden="true" strokeWidth={2.5} />
      </span>
    </button>
  )
}

/** The same tick, at the size a row that cannot toggle one wears. */
export function ReconciledMark() {
  return (
    <Check className="text-success size-3 shrink-0" aria-label="Reconciled" strokeWidth={2.5} />
  )
}
