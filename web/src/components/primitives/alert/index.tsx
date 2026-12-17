import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { HTMLAttributes, ReactNode } from 'react'

import { Icon } from '@/components/primitives/icon'
import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'

export type AlertTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral'

const toneStyles: Record<AlertTone, string> = {
  info: 'border-info/35 bg-info/10',
  success: 'border-success/35 bg-success/10',
  warning: 'border-warning/40 bg-warning/10',
  danger: 'border-danger/40 bg-danger/10',
  neutral: 'border-border bg-surface/40',
}

const toneIcons: Record<AlertTone, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
  neutral: Info,
}

type AlertProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  tone?: AlertTone
  title: string
  description?: string | undefined
  icon?: LucideIcon | undefined
  action?: ReactNode | undefined
}

/** A quiet status notice: one tone, one icon, a title and one sentence, with its action beside it on a desk and below it on a phone. */
export function Alert({
  tone = 'info',
  title,
  description,
  icon,
  action,
  className,
  ...rest
}: AlertProps) {
  const Glyph = icon ?? toneIcons[tone]
  const role = rest.role ?? (tone === 'danger' ? 'alert' : 'status')

  return (
    <div
      role={role}
      className={cn(
        'flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5',
        toneStyles[tone],
        className,
      )}
      {...rest}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon
          as={Glyph}
          size="md"
          variant={tone === 'neutral' ? 'muted' : tone}
          className="mt-0.5"
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          <Text as="p" tone="body" className="font-medium">
            {title}
          </Text>
          {description === undefined ? null : (
            <Text as="p" tone="caption" className="text-text-muted leading-relaxed">
              {description}
            </Text>
          )}
        </div>
      </div>

      {action === undefined ? null : (
        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          {action}
        </div>
      )}
    </div>
  )
}
