/**
 * Dictation through the Web Speech API, typed down to the two members this product calls. Chromium
 * and Safari ship it behind their own prefix, Firefox does not ship it at all, so everything here
 * answers "is there a recogniser" first and the screen falls back to typing when there is not.
 */
type Result = { isFinal: boolean; 0: { transcript: string } }

type ResultEvent = { resultIndex: number; results: ArrayLike<Result | undefined> }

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

export const canDictate = (): boolean => ctorOf() !== undefined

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

/** The language of a locale, named in the reader's own words: `id-ID` reads "Indonesian". */
export function languageName(locale: string): string {
  try {
    return new Intl.DisplayNames([browserLocale()], { type: 'language' }).of(locale) ?? locale
  } catch {
    return locale
  }
}

export type Dictation = { stop: () => void }

/**
 * One session: the recogniser streams interim words while the person talks and a final word when
 * it settles, then ends itself on silence. `onText` gets both, so the screen can show the sentence
 * forming; `onEnd` fires whichever way it stopped, including the microphone being denied.
 */
export function dictate(handlers: {
  onText: (text: string, final: boolean) => void
  onEnd: () => void
  /** what to listen for; absent, the browser's own language */
  locale?: string | undefined
}): Dictation | undefined {
  const Ctor = ctorOf()

  if (Ctor === undefined) {
    return undefined
  }

  const recogniser = new Ctor()
  let ended = false

  const end = () => {
    if (!ended) {
      ended = true
      handlers.onEnd()
    }
  }

  recogniser.continuous = true
  recogniser.interimResults = true
  recogniser.lang = handlers.locale ?? browserLocale()
  recogniser.addEventListener('result', (event) => {
    const { resultIndex, results } = event as unknown as ResultEvent

    for (let index = resultIndex; index < results.length; index += 1) {
      const result = results[index]

      if (result !== undefined) {
        handlers.onText(result[0].transcript, result.isFinal)
      }
    }
  })
  recogniser.addEventListener('error', end)
  recogniser.addEventListener('end', end)
  recogniser.start()

  return {
    stop: () => {
      recogniser.stop()
    },
  }
}
