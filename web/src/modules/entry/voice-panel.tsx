import { Send, Square, Mic } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'
import {
  dictationLocale,
  dictationSupport,
  languageName,
  type DictationFailure,
} from '@/modules/capture/dictation'

import { useDictation } from './dictation-session'
import { IntakeStage, StageCluster, StageControls, StageRound, StageSwap } from './intake-stage'

const chip =
  'bg-ink-950/70 rounded-full border border-white/25 px-2.5 py-1 text-[0.625rem] tracking-[0.12em] text-white/70 uppercase'

/** One sentence per cause, because a refusal a person cannot name is a refusal they cannot fix. */
const why: Record<DictationFailure, string> = {
  insecure:
    'The microphone needs a secure page. Open this instance over https and tap again — a phone will not listen over plain http.',
  unsupported: 'This browser has no speech recogniser. Type it instead, using the form beside it.',
  blocked: 'The browser is blocking the microphone. Allow it for this site, then tap again.',
  'no-mic': 'No microphone answered. Check the device, then tap again.',
  offline: 'The recogniser could not reach its service. Check the connection, then tap again.',
}

/**
 * The voice path, holding the screen. The stage is the microphone: one tap opens it, another closes
 * it, and what a person watches while they talk is the words themselves, arriving word by word, over
 * a meter that only lifts when sound reaches it.
 *
 * Sending is deliberate. A pause ends the recogniser on a phone, so the pause is not treated as a
 * decision: the session reopens and keeps listening. The send button in the bottom row is the only
 * thing that hands the sentence over. What lands is a capture, never a ledger entry, so a sentence
 * that came out wrong costs one edit instead of one receipt.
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
  const locale = dictationLocale(currency)
  const [support] = useState(dictationSupport)
  const { phase, failure, line, tried, levels, metered, speaking, listening, start, stop } =
    useDictation({ locale })

  const spoken = line.trim()
  const ready = spoken.length >= 3
  const deaf = support !== 'ok'

  const send = () => {
    if (!ready) {
      return
    }

    stop()
    onSend(spoken)
  }

  const words =
    spoken !== ''
      ? spoken
      : listening
        ? 'Listening. Say the amount and where it went.'
        : failure === undefined
          ? 'Say what you spent: “25k coffee at the corner shop”.'
          : why[failure]

  const hint = listening
    ? phase === 'retrying'
      ? 'Still listening'
      : 'Listening'
    : spoken !== ''
      ? 'Not sent yet'
      : tried
        ? 'Nothing came through. Tap to try again.'
        : 'Tap anywhere to speak'

  return (
    <IntakeStage>
      <div className="from-ink-950/85 pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 bg-gradient-to-b to-transparent px-4 pt-4 pb-10">
        <div className="pointer-events-auto">
          <StageSwap onClick={onSwap} />
        </div>

        <Text as="span" tone="caption" className={chip}>
          {deaf ? 'no speech here' : languageName(locale)}
        </Text>
      </div>

      <Button
        onClick={listening ? stop : start}
        disabled={deaf}
        className="absolute inset-0 z-0 h-full w-full rounded-none border-0 bg-transparent p-0 hover:bg-transparent"
      >
        <Text as="span" className="sr-only">
          {listening ? 'Stop listening' : 'Start listening'}
        </Text>
      </Button>

      <div className="pointer-events-none relative flex flex-1 flex-col items-center justify-center gap-8 px-6 text-center">
        <div className="w-full max-w-md space-y-3">
          <Text
            as="p"
            aria-live="polite"
            className={cn(
              'text-pretty transition-all duration-300',
              spoken === ''
                ? 'mx-auto max-w-xs text-base leading-relaxed text-white/45'
                : 'text-[1.375rem] leading-snug text-white/95 sm:text-[1.625rem]',
            )}
          >
            {words}
          </Text>

          {spoken === '' ? null : (
            <Text as="p" tone="caption" className="text-white/40">
              {listening ? 'Still listening. Tap to stop, then send' : 'Not sent yet'}
            </Text>
          )}
        </div>

        {metered ? (
          <Meter levels={levels} active={listening} />
        ) : (
          <Pulse speaking={listening && speaking} />
        )}

        <Text as="p" tone="caption" className="text-[0.75rem] text-white/35">
          {hint}
        </Text>
      </div>

      <StageControls>
        <StageCluster caption={listening ? 'Stop' : 'Say more'} align="start">
          <StageRound
            label={listening ? 'Stop listening' : 'Keep listening'}
            Icon={listening ? Square : Mic}
            onClick={listening ? stop : start}
            disabled={deaf}
          />
        </StageCluster>

        <StageCluster caption="Send" align="center">
          <StageRound
            label="Send the sentence"
            Icon={Send}
            size="lg"
            tone="accent"
            onClick={send}
            disabled={!ready}
          />
        </StageCluster>

        <span aria-hidden="true" />
      </StageControls>
    </IntakeStage>
  )
}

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
function Pulse({ speaking }: { speaking: boolean }) {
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
            'bg-porcelain-100 w-[3px] origin-center rounded-full transition-[height] duration-200 ease-out',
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
function Meter({ levels, active }: { levels: number[]; active: boolean }) {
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
          className="bg-porcelain-100 w-[3px] rounded-full transition-[height] duration-75 ease-out"
          style={{ height: `${String(Math.round(Math.max(0.04, Math.min(1, level)) * 100))}%` }}
        />
      ))}
    </div>
  )
}
