import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'
import {
  canDictate,
  dictate,
  dictationLocale,
  languageName,
  type Dictation,
} from '@/modules/capture/dictation'

import { IntakeStage, StageSwap } from './intake-stage'
import { useVoiceMeter } from './listening'

const chip =
  'bg-ink-950/70 rounded-full border border-white/25 px-2.5 py-1 text-[0.625rem] tracking-[0.12em] text-white/70 uppercase'

/**
 * The voice path, holding the screen. The stage is the control — one tap opens the microphone,
 * another closes it — and what a person watches while they talk is the microphone itself: bars that
 * move with the room, not a button pretending to listen.
 *
 * There is no send button, because there is nothing to press: when the recogniser settles, the
 * sentence is handed over and the capture opens. What lands is a capture, never a ledger entry, so
 * a sentence that came out wrong costs one edit instead of one receipt.
 *
 * The audio is never kept: the recogniser lives in the browser, the meter is an analyser with no
 * destination, and what the intake receives is the words.
 */
export function VoicePanel({
  currency,
  onSwap,
  onSend,
}: {
  /** the ledger's currency is the only signal an instance gives about who is talking */
  currency: string
  onSwap: () => void
  onSend: (text: string) => void
}) {
  const [line, setLine] = useState('')
  const [listening, setListening] = useState(false)
  const locale = dictationLocale(currency)
  const session = useRef<Dictation | undefined>(undefined)
  const settled = useRef('')
  const handed = useRef(false)
  const levels = useVoiceMeter(listening)

  useEffect(() => {
    return () => {
      session.current?.stop()
      session.current = undefined
    }
  }, [])

  // the recogniser settled: hand the sentence over, once
  const hand = () => {
    const said = settled.current.trim()

    if (handed.current || said.length < 3) {
      return
    }

    handed.current = true
    onSend(said)
  }

  const stop = () => {
    session.current?.stop()
    session.current = undefined
    setListening(false)
  }

  const start = () => {
    settled.current = line === '' ? '' : `${line} `
    handed.current = false

    const started = dictate({
      locale,
      onText: (text, final) => {
        if (final) {
          settled.current = `${settled.current}${text} `.replace(/\s+/g, ' ')
          setLine(settled.current.trim())
        } else {
          setLine(`${settled.current}${text}`.trim())
        }
      },
      onEnd: () => {
        session.current = undefined
        setListening(false)
        hand()
      },
    })

    if (started === undefined) {
      return
    }

    session.current = started
    setListening(true)
  }

  const spoken = line.trim()

  return (
    <IntakeStage>
      <div className="from-ink-950/85 pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 bg-gradient-to-b to-transparent px-4 pt-4 pb-10">
        <div className="pointer-events-auto">
          <StageSwap onClick={onSwap} />
        </div>

        <Text as="span" tone="caption" className={chip}>
          {canDictate() ? languageName(locale) : 'no speech here'}
        </Text>
      </div>

      <Button
        onClick={listening ? stop : start}
        className="absolute inset-0 z-0 h-full w-full rounded-none border-0 bg-transparent p-0 hover:bg-transparent"
      >
        <Text as="span" className="sr-only">
          {listening ? 'Stop listening' : 'Start listening'}
        </Text>
      </Button>

      <div className="pointer-events-none relative flex flex-1 flex-col items-center justify-center gap-10 px-6 text-center">
        <div className="space-y-3">
          <Text
            as="p"
            aria-live="polite"
            className={cn(
              'text-pretty transition-all duration-300',
              spoken === ''
                ? 'mx-auto max-w-xs text-base leading-relaxed text-white/45'
                : 'text-[1.5rem] leading-snug text-white/95 sm:text-[1.75rem]',
            )}
          >
            {spoken === ''
              ? listening
                ? 'Listening. Say the amount and where it went.'
                : 'Say what you spent: “25k coffee at the corner shop”.'
              : spoken}
          </Text>

          {spoken === '' ? null : (
            <Text as="p" tone="caption" className="text-white/40">
              {listening ? 'Tap to stop' : 'Tap to say more'}
            </Text>
          )}
        </div>

        <Meter levels={levels} active={listening} />

        {canDictate() ? (
          <Text as="p" tone="caption" className="text-[0.75rem] text-white/35">
            {listening
              ? 'Listening'
              : spoken === ''
                ? 'Tap anywhere to speak'
                : 'Tap anywhere to keep going'}
          </Text>
        ) : (
          <Text as="p" tone="caption" className="max-w-xs text-xs leading-relaxed text-white/45">
            This browser has no speech recogniser. Use the form beside it.
          </Text>
        )}
      </div>
    </IntakeStage>
  )
}

/** Fixed identities for the bars: the meter is positional, so its keys never move. */
const BAR_IDS = Array.from({ length: 26 }, (_, index) => `bar-${String(index)}`)

/**
 * The microphone, drawn: one bar per band of the voice, rising with it. Idle it breathes, listening
 * it answers — and a person can tell at a glance whether the room is getting through.
 */
function Meter({ levels, active }: { levels: number[]; active: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex h-24 items-center justify-center gap-[3px] transition-opacity duration-300',
        active ? 'opacity-100' : 'opacity-45',
      )}
    >
      {levels.map((level, index) => (
        <span
          key={BAR_IDS[index] ?? 'bar'}
          className="bg-porcelain-100 w-[3px] rounded-full transition-[height] duration-75 ease-out"
          style={{ height: `${String(Math.round(Math.max(0.08, Math.min(1, level)) * 100))}%` }}
        />
      ))}
    </div>
  )
}
