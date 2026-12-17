import { Camera, FileText, Inbox, Mail, Mic, Repeat, Share2, type LucideIcon } from 'lucide-react'

import { cn } from '@/shared/lib/cn'

const icons: Record<string, LucideIcon> = {
  image: Camera,
  statement: FileText,
  manual: Mic,
  email: Mail,
  recurring: Repeat,
  share: Share2,
}

/** The kind of document as a quiet tile: a receipt list keeps the eye on merchant and amount. */
export function CaptureKindIcon({
  kind,
  className,
}: {
  kind?: string | undefined
  className?: string | undefined
}) {
  const Icon = icons[kind ?? ''] ?? Inbox

  return (
    <span
      aria-hidden="true"
      className={cn(
        'border-border bg-surface-sunken text-text-muted flex size-9 shrink-0 items-center justify-center rounded-lg border',
        className,
      )}
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </span>
  )
}
