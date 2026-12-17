import { Send, Square, Mic } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import {
  dictationLocale,
  dictationSupport,
  languageName,
  type DictationFailure,
} from '@/shared/lib/dictation'

import { useLocale } from '@/app/providers'
import { useDictation } from '../model/dictation-session'
import { useCrossfade } from '../model/use-crossfade'
import type { Mode } from './intake-chooser'
import { IntakeStage, StageCluster, StageControls, StageRound, StageSwap } from './intake-stage'
import { Meter, Pulse } from './voice-meter'

const chip =
  'bg-surface rounded-full border border-border px-2.5 py-1 text-[0.625rem] tracking-[0.12em] text-text-muted uppercase'

/**
 * One sentence per cause, because a refusal a person cannot name is a refusal they cannot fix. The
 * key, not the sentence: it is the screen that knows the reader's language.
 */
const why: Record<DictationFailure, WhyKey> = {
  insecure: 'entry.voice.insecure',
  unsupported: 'entry.voice.unsupported',
  blocked: 'entry.voice.blocked',
  'no-mic': 'entry.voice.noMic',
  offline: 'entry.voice.offline',
}

type WhyKey =
  | 'entry.voice.insecure'
  | 'entry.voice.unsupported'
  | 'entry.voice.blocked'
  | 'entry.voice.noMic'
  | 'entry.voice.offline'

/** A sentence spoken is the loud thing on the stage; a prompt, a hint or a refusal stays a whisper. */
const sentenceLook = (key: string) =>
  key === 'spoken'
    ? 'text-[1.375rem] leading-snug text-text sm:text-[1.625rem]'
    : 'mx-auto max-w-xs text-base leading-relaxed text-text-muted'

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
  onSwap: (mode: Mode) => void
  onSend: (text: string) => void
}) {
  const { t } = useTranslation()
  const { language } = useLocale()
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
        ? t('entry.voice.prompt')
        : failure === undefined
          ? t('entry.voice.example')
          : t(why[failure])

  const hint = listening
    ? phase === 'retrying'
      ? t('entry.voice.stillListening')
      : t('entry.voice.listening')
    : spoken !== ''
      ? t('entry.voice.notSent')
      : tried
        ? t('entry.voice.nothingCame')
        : t('entry.voice.tapToSpeak')

  // a change of state swaps the sentence; a word arriving inside one state is written in place, so
  // dictation does not flash the whole paragraph once per token
  const wordsKey =
    spoken === ''
      ? listening
        ? 'listening'
        : failure === undefined
          ? 'idle'
          : 'failure'
      : 'spoken'

  const sentence = useCrossfade(wordsKey, words)
  const hintLine = useCrossfade(hint, hint)

  return (
    <IntakeStage>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-end gap-3 px-4 pt-4">
        <Text as="span" tone="caption" className={chip}>
          {deaf ? t('entry.voice.noSpeech') : languageName(locale, language)}
        </Text>
      </div>

      <Button
        onClick={listening ? stop : start}
        disabled={deaf}
        className="absolute inset-0 z-0 h-full w-full rounded-none border-0 bg-transparent p-0 hover:bg-transparent"
      >
        <Text as="span" className="sr-only">
          {listening ? t('entry.voice.stopListening') : t('entry.voice.startListening')}
        </Text>
      </Button>

      <div className="pointer-events-none relative flex flex-1 flex-col items-center justify-center gap-8 px-6 text-center">
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)]',
            listening ? 'opacity-100' : 'opacity-0',
          )}
        >
          <div className="stage-breath bg-accent/20 size-64 rounded-full blur-3xl" />
        </div>

        <div className="w-full max-w-md space-y-3">
          <div className="relative">
            {sentence.leaving === null ? null : (
              <Text
                aria-hidden="true"
                as="p"
                className={cn(
                  'word-out text-pretty absolute inset-x-0 top-0',
                  sentenceLook(sentence.leaving.key),
                )}
              >
                {sentence.leaving.value}
              </Text>
            )}

            <div key={sentence.current.key} className="word-in">
              <Text
                aria-live="polite"
                as="p"
                className={cn('text-pretty', sentenceLook(sentence.current.key))}
              >
                {sentence.current.value}
              </Text>
            </div>
          </div>

          {spoken === '' ? null : (
            <Text as="p" tone="caption" className="text-text-faint">
              {listening ? t('entry.voice.stillListeningTap') : t('entry.voice.notSent')}
            </Text>
          )}
        </div>
        {/* the desk measures and the phone infers, so the two meters trade places instead of snapping */}
        <div className="relative flex h-20 w-full items-center justify-center">
          <div
            aria-hidden={!metered}
            className={cn(
              'absolute inset-0 transition-opacity duration-200 ease-out',
              metered ? 'opacity-100' : 'opacity-0',
            )}
          >
            <Meter levels={levels} active={listening && metered} />
          </div>
          <div
            aria-hidden={metered}
            className={cn(
              'absolute inset-0 transition-opacity duration-200 ease-out',
              metered ? 'opacity-0' : 'opacity-100',
            )}
          >
            <Pulse speaking={listening && !metered && speaking} />
          </div>
        </div>

        <div className="relative min-h-4 w-full">
          {hintLine.leaving === null ? null : (
            <Text
              aria-hidden="true"
              as="p"
              tone="caption"
              className="word-out text-[0.75rem] text-text-faint absolute inset-x-0 top-0"
            >
              {hintLine.leaving.value}
            </Text>
          )}

          <div key={hintLine.current.key} className="word-in">
            <Text as="p" tone="caption" className="text-[0.75rem] text-text-faint">
              {hintLine.current.value}
            </Text>
          </div>
        </div>
      </div>

      <StageControls>
        <div className="flex">
          <StageSwap current="voice" onPick={onSwap} />
        </div>

        <StageCluster caption={t('entry.voice.send')} align="center">
          <span className="relative inline-flex">
            {ready ? (
              <span
                aria-hidden="true"
                className="stage-ring border-accent pointer-events-none absolute inset-0 rounded-full border"
              />
            ) : null}
            <StageRound
              label={t('entry.voice.sendSentence')}
              Icon={Send}
              size="lg"
              tone="accent"
              onClick={send}
              disabled={!ready}
            />
          </span>
        </StageCluster>

        <StageCluster
          caption={listening ? t('entry.voice.stop') : t('entry.voice.sayMore')}
          align="end"
        >
          <StageRound
            label={listening ? t('entry.voice.stopListening') : t('entry.voice.keepListening')}
            Icon={listening ? Square : Mic}
            onClick={listening ? stop : start}
            disabled={deaf}
          />
        </StageCluster>
      </StageControls>
    </IntakeStage>
  )
}
