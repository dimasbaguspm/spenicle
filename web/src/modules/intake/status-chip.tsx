import { cn } from '@/lib/cn'

/** One mail's state, drawn the same everywhere: a dot, the word, and the colour it earned. */
export function StatusChip({
  label,
  tone,
  className,
}: {
  label: string
  tone: string
  className?: string | undefined
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-current px-2 py-0.5 text-[0.6875rem] tracking-[0.08em] uppercase',
        tone,
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  )
}
