import { Camera, Keyboard, Mic } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/shared/lib/cn'

export type Mode = 'choose' | 'manual' | 'photo' | 'voice'

/** The three ways in. No label: the catalog has the words, keyed by the mode. */
export const intakes = [
  { mode: 'manual', key: 'entry.intake.type', Icon: Keyboard },
  { mode: 'photo', key: 'entry.intake.snap', Icon: Camera },
  { mode: 'voice', key: 'entry.intake.say', Icon: Mic },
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
  const { t } = useTranslation()

  return (
    <div className="grid gap-2">
      {intakes.map((intake) => (
        <button
          key={intake.mode}
          type="button"
          aria-label={t(intake.key)}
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
          <span className="min-w-0 text-sm font-medium">{t(intake.key)}</span>
        </button>
      ))}
    </div>
  )
}
