import { cn } from '@/shared/lib/cn'

const tones = [
  'bg-primary-soft text-primary',
  'bg-accent/15 text-accent',
  'bg-info/15 text-info',
  'bg-success/15 text-success',
  'bg-warning/15 text-warning',
] as const

/** One stable mark per sender: an initial, tinted from the address so the same shop reads alike. */
export function SenderAvatar({
  name,
  address,
  className,
}: {
  name?: string | undefined
  address?: string | undefined
  className?: string | undefined
}) {
  const label = (name ?? '').trim() || (address ?? '').trim() || '?'
  let hash = 0

  for (const char of (address ?? name ?? '').toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold uppercase',
        tones[hash % tones.length],
        className,
      )}
    >
      {label.slice(0, 1)}
    </span>
  )
}
