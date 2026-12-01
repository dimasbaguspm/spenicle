import { Mic, Send, Square } from 'lucide-react'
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

const chip =
  'bg-ink-950/70 rounded-full border border-white/25 px-2.5 py-1 text-[0.625rem] tracking-[0.12em] text-white/70 uppercase'

/**
 * The voice path, holding the screen: the words arrive as they are spoken, and the sentence is the
 * page rather than a box on it — this is the one intake where reading back what was said is the whole
 * job, so it gets the room. The audio is never kept: the recogniser lives in the browser, and what
 * the intake receives is the sentence, which the rail reads exactly as it reads a receipt.
 *
 * A device with no recogniser keeps the screen and loses only the orb, which is why the sentence is
 * allowed to be empty and the Send button is the only thing that needs words.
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
    settled.current = line === '' ? '' : `${line} `

    const started = dictate({
      locale,
      onText: (text, final) => {
        if (final) {
          settled.current = `${settled.current}${text} `.replace(/\s+/g, ' ')
          setLine(settled.current)
        } else {
          setLine(`${settled.current}${text}`)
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
    setListening(true)
  }

  return (
    <IntakeStage>
      <div className="from-ink-950/85 pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 bg-gradient-to-b to-transparent px-4 pt-4 pb-10">
        <div className="pointer-events-auto">
          <StageSwap onClick={onSwap} />
        </div>

        <Text as="span" tone="caption" className={chip}>
          {canDictate() ? languageName(locale) : 'no speech here'}
        </Text>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-9 px-6 text-center">
        <Text
          as="p"
          aria-live="polite"
          className={cn(
            'text-pretty transition-colors duration-300',
            line === ''
              ? 'max-w-xs text-base leading-relaxed text-white/40'
              : 'text-[1.375rem] leading-snug text-white/95 sm:text-2xl',
          )}
        >
          {line === '' ? 'Say what you spent — “25k coffee at the corner shop”.' : line.trim()}
        </Text>

        {canDictate() ? (
          <div className="relative flex items-center justify-center">
            {listening ? (
              <>
                <span
                  aria-hidden="true"
                  className="absolute size-24 animate-ping rounded-full bg-white/15"
                />
                <span
                  aria-hidden="true"
                  className="absolute size-24 animate-ping rounded-full bg-white/10 [animation-delay:450ms]"
                />
              </>
            ) : null}

            <Button
              aria-label={listening ? 'Stop listening' : 'Start listening'}
              aria-pressed={listening}
              onClick={listening ? stop : start}
              className={cn(
                'relative size-24 rounded-full p-0 transition-all duration-300 active:scale-95',
                listening
                  ? 'bg-cherry-500 hover:bg-cherry-500 border-cherry-300 scale-105 text-white shadow-[0_0_0_10px_rgba(178,58,63,0.18)]'
                  : 'bg-porcelain-50 text-ink-950 border-porcelain-100 hover:bg-white',
              )}
            >
              {listening ? (
                <span className="flex h-5 items-end gap-1" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
                    <span
                      key={bar}
                      className="listening-bar w-1 rounded-full bg-current"
                      style={{ animationDelay: `${String(bar * 90)}ms` }}
                    />
                  ))}
                </span>
              ) : (
                <Mic className="size-9" aria-hidden="true" strokeWidth={1.5} />
              )}
            </Button>
          </div>
        ) : null}

        {canDictate() ? null : (
          <Text as="p" tone="caption" className="max-w-xs text-xs leading-relaxed text-white/45">
            This browser has no speech recogniser. The keyboard's own dictation still works, and so
            does the form beside it.
          </Text>
        )}
      </div>

      <div className="from-ink-950/90 relative z-10 bg-gradient-to-t to-transparent px-5 pt-6 pb-4">
        <Button
          block
          size="lg"
          disabled={line.trim().length < 3}
          leadingIcon={listening ? Square : Send}
          className="bg-porcelain-50 text-ink-950 border-porcelain-100 hover:bg-white rounded-full py-3.5"
          onClick={() => {
            stop()
            onSend(line.trim())
          }}
        >
          {listening ? 'Stop first, then send' : 'Send'}
        </Button>
      </div>
    </IntakeStage>
  )
}
