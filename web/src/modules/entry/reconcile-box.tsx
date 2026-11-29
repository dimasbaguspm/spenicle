import { Check } from 'lucide-react'

/**
 * The tickbox a statement is audited with. It is a button, not a checkbox input, because it sits
 * inside the row's own link: a click on it must not open the entry.
 */
export function ReconcileBox({
  reconciled,
  onToggle,
}: {
  reconciled: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={reconciled}
      aria-label={reconciled ? 'Take the tick back' : 'Mark as reconciled'}
      title={reconciled ? 'Take the tick back' : 'Mark as reconciled'}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onToggle()
      }}
      className="border-border text-success hover:border-accent focus-visible:ring-accent/50 grid size-4 shrink-0 place-items-center rounded border transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      {reconciled ? <Check className="size-3" aria-hidden="true" strokeWidth={2.5} /> : null}
    </button>
  )
}

/** The same tick, at the size a row that cannot toggle one wears. */
export function ReconciledMark() {
  return (
    <Check className="text-success size-3 shrink-0" aria-label="Reconciled" strokeWidth={2.5} />
  )
}
