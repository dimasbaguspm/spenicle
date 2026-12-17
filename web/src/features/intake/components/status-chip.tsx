import { cn } from '@/shared/lib/cn'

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
        'inline-flex shrink-0 items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.02em]',
        tone,
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  )
}
