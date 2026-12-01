import { Camera, Keyboard, Mic } from 'lucide-react'

import { cn } from '@/lib/cn'

export type Mode = 'choose' | 'manual' | 'photo' | 'voice'

export const intakes = [
  {
    mode: 'manual',
    label: 'Type it',
    Icon: Keyboard,
  },
  {
    mode: 'photo',
    label: 'Snap it',
    Icon: Camera,
  },
  {
    mode: 'voice',
    label: 'Say it',
    Icon: Mic,
  },
] as const

/** The three ways in, as cards: a phone gets the page, a desk gets the rail. */
export function IntakeChooser({
  active,
  onPick,
  big,
}: {
  active: Mode
  onPick: (mode: Mode) => void
  big?: boolean
}) {
  return (
    <div className="grid gap-2">
      {intakes.map((intake) => (
        <button
          key={intake.mode}
          type="button"
          aria-label={intake.label}
          onClick={() => {
            onPick(intake.mode)
          }}
          className={cn(
            'border-border flex items-start gap-3 rounded-lg border text-left transition-colors',
            big === true ? 'p-5' : 'p-4',
            active === intake.mode
              ? 'border-border-strong bg-surface'
              : 'bg-surface-sunken hover:border-border-strong',
          )}
        >
          <intake.Icon
            className="text-text-muted mt-0.5 size-4 shrink-0"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <span className="min-w-0 text-sm font-medium">{intake.label}</span>
        </button>
      ))}
    </div>
  )
}
