import { cn } from '@/shared/lib/cn'

/** Fixed identities for the bars: the meter is positional, so its keys never move. */
const BAR_IDS = Array.from({ length: 26 }, (_, index) => `bar-${String(index)}`)

/** The breathing bars a phone gets: fixed identities, one per beat of the stagger. */
const PULSE_IDS = Array.from({ length: 5 }, (_, index) => `pulse-${String(index)}`)

/**
 * The phone's meter. A pocket device gives its microphone to one reader at a time, so the analyser is
 * not available while the recogniser has it — and the recogniser reports a voice starting and
 * stopping, never a level. So the stage breathes on the arrivals instead of drawing a waveform it
 * did not measure: five bars, tallest in the middle, rising together while words are coming.
 */
export function Pulse({ speaking }: { speaking: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex h-20 items-center justify-center gap-1.5 transition-opacity duration-300',
        speaking ? 'opacity-100' : 'opacity-35',
      )}
    >
      {PULSE_IDS.map((id, index) => (
        <span
          key={id}
          className={cn(
            'bg-accent w-[3px] origin-center rounded-full transition-[height] duration-200 ease-out',
            speaking ? 'speech-pulse' : '',
          )}
          style={{
            height: `${String(40 + (2 - Math.abs(2 - index)) * 8)}%`,
            animationDelay: `${String(index * 90)}ms`,
          }}
        />
      ))}
    </div>
  )
}

/**
 * The microphone, drawn: one bar per slice of the voice, rising with it. Quiet it lies flat, and a
 * person can tell at a glance whether the room is getting through.
 */
export function Meter({ levels, active }: { levels: number[]; active: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex h-20 items-center justify-center gap-[3px] transition-opacity duration-300',
        active ? 'opacity-100' : 'opacity-35',
      )}
    >
      {levels.map((level, index) => (
        <span
          key={BAR_IDS[index] ?? 'bar'}
          className="bg-accent w-[3px] rounded-full transition-[height] duration-75 ease-out"
          style={{ height: `${String(Math.round(Math.max(0.04, Math.min(1, level)) * 100))}%` }}
        />
      ))}
    </div>
  )
}
