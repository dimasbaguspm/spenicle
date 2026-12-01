import { Send, Square, Mic } from 'lucide-react'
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

import { IntakeStage, StageCluster, StageControls, StageRound, StageSwap } from './intake-stage'
import { useVoiceMeter } from './listening'

const chip =
  'bg-ink-950/70 rounded-full border border-white/25 px-2.5 py-1 text-[0.625rem] tracking-[0.12em] text-white/70 uppercase'

/**
 * The voice path, holding the screen. The stage is the microphone: one tap opens it, another closes
 * it, and what a person watches while they talk is the words themselves, arriving word by word, over
 * a meter that only lifts when sound reaches it.
 *
 * Sending is deliberate. The recogniser stops on a pause and keeps what it heard, so nothing is
 * taken from under a thumb that was still talking; the send button in the bottom row hands the
 * sentence over. What lands is a capture, never a ledger entry, so a sentence that came out wrong
 * costs one edit instead of one receipt.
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
  const [tried, setTried] = useState(false)
  const locale = dictationLocale(currency)
  const session = useRef<Dictation | undefined>(undefined)
  const settled = useRef('')
  const levels = useVoiceMeter(listening)
  const spoken = line.trim()
  const ready = spoken.length >= 3

  useEffect(() => {
    return () => {
      session.current?.stop()
      session.current = undefined
    }
  }, [])

  const stop = () => {
    session.current?.stop()
    session.current = undefined
    setListening(false)
  }

  const start = () => {
    settled.current = spoken === '' ? '' : `${spoken} `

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
      },
    })

    if (started === undefined) {
      return
    }

    session.current = started
    setTried(true)
    setListening(true)
  }

  const send = () => {
    if (!ready) {
      return
    }

    stop()
    onSend(spoken)
  }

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
            {spoken === ''
              ? listening
                ? 'Listening. Say the amount and where it went.'
                : canDictate()
                  ? 'Say what you spent: “25k coffee at the corner shop”.'
                  : 'This browser has no speech recogniser. Use the form beside it.'
              : spoken}
          </Text>

          {spoken === '' ? null : (
            <Text as="p" tone="caption" className="text-white/40">
              {listening ? 'Still listening. Tap to stop, then send' : 'Not sent yet'}
            </Text>
          )}
        </div>

        <Meter levels={levels} active={listening} />

        <Text as="p" tone="caption" className="text-[0.75rem] text-white/35">
          {listening
            ? 'Listening'
            : spoken === ''
              ? tried
                ? 'Nothing came through. Tap to try again.'
                : 'Tap anywhere to speak'
              : 'Tap anywhere to say more'}
        </Text>
      </div>

      <StageControls>
        <StageCluster caption={listening ? 'Stop' : 'Say more'} align="start">
          <StageRound
            label={listening ? 'Stop listening' : 'Keep listening'}
            Icon={listening ? Square : Mic}
            onClick={listening ? stop : start}
            disabled={!canDictate()}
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

/**
 * The microphone, drawn: one bar per band of the voice, rising with it. Quiet it lies flat, and a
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
