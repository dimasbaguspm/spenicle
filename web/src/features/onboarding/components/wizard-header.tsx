import type { ReactNode } from 'react'

import { Brand } from '@/app/layouts'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

/** The brand, progress bar and optional action shared by the setup wizard and the first-run tour. */
export function WizardHeader({
  kicker,
  progress,
  steps,
  activeIndex,
  stepsLabel,
  action,
}: {
  kicker: string
  progress: string
  steps: readonly string[]
  activeIndex: number
  stepsLabel: string
  action?: ReactNode | undefined
}) {
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Brand size="sm" />
          <div className="min-w-0 space-y-0.5">
            <Text as="p" tone="section" className="text-text-faint">
              {kicker}
            </Text>
            <Text as="p" tone="caption" className="text-text-muted">
              {progress}
            </Text>
          </div>
        </div>
        {action === undefined ? null : <div className="shrink-0">{action}</div>}
      </header>

      <ol className="grid grid-cols-4 gap-2" aria-label={stepsLabel}>
        {steps.map((label, position) => {
          const done = position < activeIndex
          const current = position === activeIndex

          return (
            <li
              key={label}
              className="min-w-0 space-y-1.5"
              aria-current={current ? 'step' : undefined}
            >
              <span
                className={cn(
                  'block h-1 rounded-full transition-colors',
                  position <= activeIndex ? 'bg-accent' : 'bg-border',
                )}
              />
              <Text
                as="span"
                tone="caption"
                className={cn(
                  'block truncate text-[0.6875rem]',
                  current ? 'text-text' : done ? 'text-text-muted' : 'text-text-faint',
                )}
              >
                {label}
              </Text>
            </li>
          )
        })}
      </ol>
    </>
  )
}
