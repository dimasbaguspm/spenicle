import { useCallback, useEffect, useRef, useState } from 'react'

import {
  dictate,
  dictationSupport,
  singleMicrophone,
  type Dictation,
  type DictationEnd,
  type DictationFailure,
} from '@/modules/capture/dictation'

import { unlockAudio, useVoiceMeter } from './listening'

/**
 * How many times a session restarts itself before the screen asks for a thumb again. A phone ends
 * recognition at the first pause — `continuous` is honoured on a desk and ignored in a pocket — so
 * the number that matters is "how long can a person think mid-sentence", and six pauses is a
 * paragraph. Past it the stage is idle and the words so far are still on it.
 */
const MAX_RESTARTS = 6

/** A beat between sessions: a recogniser reopened in the same task is refused on Android. */
const RESTART_DELAY = 220

/** Longer when the meter is dropped, because its stream has to be released first. */
const CONFLICT_DELAY = 420

/** How long a voice keeps the pulse up, when the recogniser never says it stopped. */
const SPEECH_HOLD = 1400

export type VoicePhase = 'idle' | 'listening' | 'retrying' | 'blocked' | 'unavailable'

export type VoiceSession = {
  phase: VoicePhase
  /** why the microphone is not open, when it is not: one cause, so the screen names one thing */
  failure: DictationFailure | undefined
  /** the sentence so far, interim words included */
  line: string
  /** whether a session was ever opened, so a first tap that heard nothing reads differently */
  tried: boolean
  levels: number[]
  /** whether this device can afford an analyser beside the recogniser at all */
  metered: boolean
  /** whether a voice is arriving right now, for a stage with no analyser to draw */
  speaking: boolean
  listening: boolean
  start: () => void
  stop: () => void
}

/**
 * The microphone as a session, not as a boolean. It owns the recogniser, the meter, the restart
 * policy and the reasons a phone gives for refusing, so the stage renders what is happening instead
 * of deciding it.
 *
 * Two things make this work in a pocket and not only on a desk. The first is the restart: Android
 * ignores `continuous` and closes the session at the first pause, which is rarely the end of what a
 * person is saying, so a pause reopens the recogniser and keeps the words. The second is the meter:
 * it opens its own stream, and a phone that will not hand the same microphone to two readers answers
 * `audio-capture`. The meter is the one that gives way — it is decoration, the words are the point.
 */
export function useDictation({ locale }: { locale: string }): VoiceSession {
  const [phase, setPhase] = useState<VoicePhase>('idle')
  const [failure, setFailure] = useState<DictationFailure>()
  const [line, setLine] = useState('')
  const [tried, setTried] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [speaking, setSpeaking] = useState(false)

  const session = useRef<Dictation | undefined>(undefined)
  const settled = useRef('')
  const wants = useRef(false)
  const restarts = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const quiet = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // a phone is the device where the meter has to give way before it is even asked
  const metered = !singleMicrophone()
  const listening = phase === 'listening' || phase === 'retrying'
  // the meter is the reader that loses a fight over the microphone, so it is the one that is dropped
  const levels = useVoiceMeter(listening && !conflict && metered)

  /**
   * The pulse, for a stage with no analyser: the recogniser says a voice started and stopped, never
   * how loud it is, so the phone breathes on the arrivals instead of claiming a level it did not
   * measure. The hold is the fallback for a browser that forgets `speechend`.
   */
  const speak = useCallback((active: boolean) => {
    clearTimeout(quiet.current)
    quiet.current = undefined
    setSpeaking(active)

    if (!active) {
      return
    }

    quiet.current = setTimeout(() => {
      setSpeaking(false)
    }, SPEECH_HOLD)
  }, [])

  const close = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = undefined
    clearTimeout(quiet.current)
    quiet.current = undefined
    setSpeaking(false)
    session.current?.abort()
    session.current = undefined
  }, [])

  /** The session that reopens the recogniser after the browser closed it. Assigned below. */
  const reopen = useRef<() => void>(() => {
    /* a restart can only be scheduled by a session that already exists */
  })

  const restart = useCallback((delay: number) => {
    restarts.current += 1
    setPhase('retrying')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      reopen.current()
    }, delay)
  }, [])

  const onEnd = useCallback(
    (end: DictationEnd) => {
      session.current = undefined

      if (end.kind === 'failed') {
        // a device that will not share its microphone with the analyser can still dictate: give the
        // meter up, remember that this device needs it gone, and try the words again
        if (end.failure === 'no-mic' && !conflict) {
          setConflict(true)
          restart(CONFLICT_DELAY)
          return
        }

        wants.current = false
        setFailure(end.failure)
        setPhase(
          end.failure === 'unsupported' || end.failure === 'insecure' ? 'unavailable' : 'blocked',
        )
        return
      }

      if (!wants.current || end.kind === 'stopped') {
        setPhase('idle')
        return
      }

      if (restarts.current >= MAX_RESTARTS) {
        wants.current = false
        setPhase('idle')
        return
      }

      // a second session that ends with nothing heard, while the meter holds the microphone, is the
      // collision rather than a quiet room: give the reader up and let the words be heard
      if (restarts.current >= 1 && !conflict && metered) {
        setConflict(true)
        restart(CONFLICT_DELAY)
        return
      }

      restart(RESTART_DELAY)
    },
    [conflict, metered, restart],
  )

  const open = useCallback(() => {
    const opened = dictate({
      locale,
      onSpeech: speak,
      onText: (text, final) => {
        // words arriving are themselves a voice: a browser that never fires `speechstart` still
        // gets a pulse, because the pulse follows the thing a person is watching
        speak(true)

        if (final) {
          // a sentence that landed settles the question the restart cap was counting
          restarts.current = 0
          settled.current = `${settled.current}${text} `.replace(/\s+/g, ' ')
          setLine(settled.current.trim())
          return
        }

        setLine(`${settled.current}${text}`.trim())
      },
      onEnd,
    })

    if (opened === undefined) {
      wants.current = false
      setFailure('unsupported')
      setPhase('unavailable')
      return
    }

    session.current = opened
    setPhase('listening')
  }, [locale, onEnd, speak])

  useEffect(() => {
    reopen.current = open
  }, [open])

  const start = useCallback(() => {
    const support = dictationSupport()

    if (support !== 'ok') {
      wants.current = false
      setFailure(support)
      setPhase('unavailable')
      return
    }

    if (wants.current) {
      return
    }

    // the tap is the only moment a phone lets audio start, so the context is born in this handler,
    // before anything is awaited: one born later is suspended and hands the meter zeros forever
    if (metered) {
      unlockAudio()
    }

    wants.current = true
    restarts.current = 0
    settled.current = line === '' ? '' : `${line} `
    setFailure(undefined)
    setTried(true)
    open()
  }, [line, metered, open])

  const stop = useCallback(() => {
    wants.current = false
    close()
    setPhase('idle')
  }, [close])

  useEffect(() => {
    return () => {
      wants.current = false
      close()
    }
  }, [close])

  // a screen that is not on screen cannot listen: Android reclaims the microphone anyway, and the
  // session left behind is the one that never answers again
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden' && wants.current) {
        wants.current = false
        close()
        setPhase('idle')
      }
    }

    document.addEventListener('visibilitychange', onHidden)

    return () => {
      document.removeEventListener('visibilitychange', onHidden)
    }
  }, [close])

  return { phase, failure, line, tried, levels, metered, speaking, listening, start, stop }
}
