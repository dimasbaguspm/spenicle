/**
 * Dictation through the Web Speech API, typed down to the members this product calls. Chromium and
 * Safari ship it behind their own prefix, Firefox does not ship it at all, and every browser refuses
 * the microphone to a page that is not a secure context — a phone reached over plain http gets
 * silence, not an error. Everything here answers "can this page dictate at all" first, and the
 * screen falls back to typing when the answer is no.
 */
type Result = { isFinal: boolean; 0: { transcript: string } }

type ResultEvent = { resultIndex: number; results: ArrayLike<Result | undefined> }

type ErrorEvent = { error?: string }

type Recogniser = EventTarget & {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  abort: () => void
}

type RecogniserCtor = new () => Recogniser

type SpeechScope = {
  SpeechRecognition?: RecogniserCtor
  webkitSpeechRecognition?: RecogniserCtor
}

const ctorOf = (): RecogniserCtor | undefined => {
  if (typeof window === 'undefined') {
    return undefined
  }

  const scope = window as unknown as SpeechScope

  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition
}

/**
 * The three answers a screen has to tell apart, because each one needs a different sentence: a
 * browser with no recogniser, a page a microphone cannot be opened on, and one that can dictate.
 */
export type DictationSupport = 'ok' | 'insecure' | 'unsupported'

export function dictationSupport(): DictationSupport {
  if (ctorOf() === undefined) {
    return 'unsupported'
  }

  // the refusal is not an error the browser reports: `start()` answers nothing and the session ends,
  // so the page has to say why before a thumb taps a microphone that was never allowed to open
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    return 'insecure'
  }

  return 'ok'
}

export const canDictate = (): boolean => dictationSupport() === 'ok'

/**
 * Whether the device hands its microphone to one reader at a time. A phone does: it gives the stream
 * to whoever asked last and answers the other with silence, not with an error — so a recogniser and
 * an analyser cannot both listen, and a session that opens the second one hears nothing while the
 * meter it opened dances. `any-pointer: coarse` is the closest a page can ask; a laptop that also
 * has a touch screen counts, which errs on the side of the words.
 */
export function singleMicrophone(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }

  return window.matchMedia('(any-pointer: coarse)').matches
}

/**
 * The speech locale a base currency implies. A currency is not a language, but it is the one signal
 * an instance gives, and it beats the browser's default: an IDR household dictating into an en-US
 * recogniser gets words nobody typed. EUR is deliberately absent, because it is twenty languages,
 * and there the browser's own setting is the better guess.
 */
const locales: Record<string, string> = {
  AUD: 'en-AU',
  BRL: 'pt-BR',
  CAD: 'en-CA',
  CHF: 'de-CH',
  CNY: 'zh-CN',
  CZK: 'cs-CZ',
  DKK: 'da-DK',
  GBP: 'en-GB',
  HKD: 'zh-HK',
  HUF: 'hu-HU',
  IDR: 'id-ID',
  ILS: 'he-IL',
  INR: 'hi-IN',
  ISK: 'is-IS',
  JPY: 'ja-JP',
  KRW: 'ko-KR',
  MXN: 'es-MX',
  MYR: 'ms-MY',
  NOK: 'nb-NO',
  NZD: 'en-NZ',
  PHP: 'fil-PH',
  PLN: 'pl-PL',
  RON: 'ro-RO',
  SEK: 'sv-SE',
  SGD: 'en-SG',
  THB: 'th-TH',
  TRY: 'tr-TR',
  USD: 'en-US',
  ZAR: 'en-ZA',
}

const browserLocale = (): string =>
  typeof navigator === 'undefined' || navigator.language === '' ? 'en-US' : navigator.language

/** What the recogniser should listen for, given the currency the ledger is kept in. */
export function dictationLocale(currency: string): string {
  return locales[currency.toUpperCase()] ?? browserLocale()
}

/**
 * The language of a locale, named in the reader's own words: `id-ID` reads "Indonesian" in English
 * and "Indonesia" in Indonesian. The language is passed in, because the reader chose it and the
 * device's tag is only the default that choice started from.
 */
export function languageName(locale: string, language: string): string {
  try {
    return new Intl.DisplayNames([language], { type: 'language' }).of(locale) ?? locale
  } catch {
    return locale
  }
}

/**
 * The ways a session dies, each with one cause: a refused permission, no capture device, a service
 * the page cannot reach, or a browser that has none of this at all. A recoverable end is not here —
 * a pause is not a failure, and it is the session's job to keep listening through one.
 */
export type DictationFailure = 'insecure' | 'unsupported' | 'blocked' | 'no-mic' | 'offline'

/** Why a session stopped. `silence` and `ended` are the recogniser's own pauses, not the person's. */
export type DictationEnd =
  | { kind: 'stopped' }
  | { kind: 'silence' }
  | { kind: 'ended' }
  | { kind: 'failed'; failure: DictationFailure }

const failures: Record<string, DictationFailure> = {
  'not-allowed': 'blocked',
  'service-not-allowed': 'blocked',
  'audio-capture': 'no-mic',
  network: 'offline',
  'language-not-supported': 'unsupported',
  'bad-grammar': 'unsupported',
}

export type Dictation = { stop: () => void; abort: () => void }

/**
 * One session: the recogniser streams interim words while the person talks and a final word when it
 * settles, then ends itself on silence. `onText` gets both, so the screen can show the sentence
 * forming; `onEnd` fires exactly once, whichever way it stopped, and says which way that was.
 *
 * `stop` asks for the words it has heard and ends; `abort` drops the session where it stands, which
 * is what an unmount wants — a phone that keeps a recogniser open in a closed screen keeps its
 * microphone light on.
 */
export function dictate(handlers: {
  onText: (text: string, final: boolean) => void
  onEnd: (end: DictationEnd) => void
  /** the recogniser's own "a voice started" and "it stopped": the one meter a phone can afford */
  onSpeech?: ((active: boolean) => void) | undefined
  /** what to listen for; absent, the browser's own language */
  locale?: string | undefined
}): Dictation | undefined {
  const Ctor = ctorOf()

  if (Ctor === undefined) {
    return undefined
  }

  const recogniser = new Ctor()
  let ended = false
  let stopping = false
  let silence = false
  let failure: DictationFailure | undefined

  const finish = () => {
    if (ended) {
      return
    }

    ended = true
    handlers.onSpeech?.(false)

    if (stopping) {
      handlers.onEnd({ kind: 'stopped' })
      return
    }

    if (failure !== undefined) {
      handlers.onEnd({ kind: 'failed', failure })
      return
    }

    handlers.onEnd(silence ? { kind: 'silence' } : { kind: 'ended' })
  }

  // `continuous` is honoured on a desk and ignored in a pocket: Android holds every result until the
  // session is stopped, so a phone is better served by one phrase per session and a restart, which
  // the caller already does. Asking for the behaviour the device does not have is what leaves a
  // person talking to a screen that never answers.
  recogniser.continuous = !singleMicrophone()
  recogniser.interimResults = true
  recogniser.lang = handlers.locale ?? browserLocale()

  recogniser.addEventListener('speechstart', () => {
    handlers.onSpeech?.(true)
  })

  recogniser.addEventListener('speechend', () => {
    handlers.onSpeech?.(false)
  })

  recogniser.addEventListener('result', (event) => {
    const { resultIndex, results } = event as unknown as ResultEvent

    for (let index = resultIndex; index < results.length; index += 1) {
      const result = results[index]

      if (result !== undefined) {
        handlers.onText(result[0].transcript, result.isFinal)
      }
    }
  })

  recogniser.addEventListener('error', (event) => {
    const named = (event as unknown as ErrorEvent).error ?? ''

    // a pause is the one "error" every phone reports: it is the end of a sentence, not a refusal
    if (named === 'no-speech') {
      silence = true
      return
    }

    // `aborted` is what a stop, a screen going away and a phone reclaiming its microphone all look
    // like, so it is not a cause a screen can name: `finish` reports the end it already knows
    const mapped = failures[named]

    if (mapped !== undefined) {
      failure = mapped
    }
  })

  recogniser.addEventListener('end', finish)

  try {
    recogniser.start()
  } catch (cause) {
    // a recogniser that is already running is the state this call wanted; anything else means the
    // page was refused before it ever opened a microphone
    const named = (cause as { name?: string }).name ?? ''

    if (named !== 'InvalidStateError') {
      failure = failure ?? 'blocked'
      finish()
    }
  }

  return {
    stop: () => {
      stopping = true

      try {
        recogniser.stop()
      } catch {
        finish()
      }
    },
    abort: () => {
      stopping = true

      try {
        recogniser.abort()
      } catch {
        /* an aborted session that was already over has nothing left to close */
      }

      finish()
    },
  }
}
