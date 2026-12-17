import { afterEach, describe, expect, it } from 'vitest'

import {
  canDictate,
  dictate,
  dictationLocale,
  dictationSupport,
  languageName,
  singleMicrophone,
  type DictationEnd,
} from './dictation'

/** One session of the browser's recogniser: the events, in the order the real one fires them. */
class FakeRecognition extends EventTarget {
  continuous = false
  interimResults = false
  lang = ''
  starts = 0
  stops = 0

  start() {
    this.starts += 1
  }

  stop() {
    this.stops += 1
    this.fire('end')
  }

  abort() {
    this.fire('end')
  }

  says(text: string, final: boolean) {
    this.dispatchEvent(
      Object.assign(new Event('result'), {
        resultIndex: 0,
        results: [{ isFinal: final, 0: { transcript: text } }],
      }),
    )
  }

  refuses(error: string) {
    this.dispatchEvent(Object.assign(new Event('error'), { error }))
    this.fire('end')
  }

  fire(name: string) {
    this.dispatchEvent(new Event(name))
  }
}

const install = (): FakeRecognition => {
  const fake = new FakeRecognition()

  Object.assign(window, {
    SpeechRecognition: function Ctor() {
      return fake
    },
  })

  return fake
}

const uninstall = () => {
  Reflect.deleteProperty(window, 'SpeechRecognition')
  Reflect.deleteProperty(window, 'webkitSpeechRecognition')
}

const realMatchMedia = window.matchMedia

/** A phone, as far as a page can tell: every pointer it has is a finger. */
const stubCoarsePointer = (coarse: boolean) => {
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: coarse && query === '(any-pointer: coarse)',
      media: query,
      onchange: null,
      addListener: () => {
        /* jsdom keeps no listener list: nothing re-evaluates mid-test */
      },
      removeListener: () => {
        /* jsdom keeps no listener list: nothing re-evaluates mid-test */
      },
      addEventListener: () => {
        /* jsdom keeps no listener list: nothing re-evaluates mid-test */
      },
      removeEventListener: () => {
        /* jsdom keeps no listener list: nothing re-evaluates mid-test */
      },
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList
}

afterEach(() => {
  uninstall()
  window.matchMedia = realMatchMedia
})

/** What one session said while it ran. */
const run = () => {
  const heard: { text: string; final: boolean }[] = []
  const ends: DictationEnd[] = []
  const speech: boolean[] = []

  return {
    heard,
    ends,
    speech,
    start: (): ReturnType<typeof dictate> =>
      dictate({
        locale: 'id-ID',
        onText: (text, final) => {
          heard.push({ text, final })
        },
        onEnd: (end) => {
          ends.push(end)
        },
        onSpeech: (active) => {
          speech.push(active)
        },
      }),
  }
}

describe('dictationSupport', () => {
  it('has no answer on a browser without a recogniser', () => {
    expect(dictationSupport()).toBe('unsupported')
    expect(canDictate()).toBe(false)
  })

  it('reads a secure page with a recogniser as ready', () => {
    install()

    expect(dictationSupport()).toBe('ok')
    expect(canDictate()).toBe(true)
  })

  it('names an insecure origin, because the microphone never opens on one', () => {
    install()
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true })

    expect(dictationSupport()).toBe('insecure')

    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
  })
})

describe('singleMicrophone', () => {
  it('reads a touch device as a device with one microphone', () => {
    stubCoarsePointer(true)

    expect(singleMicrophone()).toBe(true)
  })

  it('leaves a pointer device to run the recogniser continuously', () => {
    stubCoarsePointer(false)

    expect(singleMicrophone()).toBe(false)
  })
})

describe('dictationLocale', () => {
  it('listens for the language a currency implies', () => {
    expect(dictationLocale('IDR')).toBe('id-ID')
    expect(dictationLocale('usd')).toBe('en-US')
  })

  it('falls back to the browser when the currency names no language', () => {
    expect(dictationLocale('EUR')).toBe(navigator.language === '' ? 'en-US' : navigator.language)
  })

  it('names a language in the language it was asked for', () => {
    const tests = [
      { language: 'en', want: 'Indonesian (Indonesia)' },
      { language: 'id', want: 'Indonesia (Indonesia)' },
    ]

    const wrong = tests.filter((test) => languageName('id-ID', test.language) !== test.want)

    expect(wrong).toStrictEqual([])
  })
})

describe('dictate', () => {
  it('has nothing to open without a recogniser', () => {
    expect(run().start()).toBeUndefined()
  })

  it('opens one session, listening for the locale it was given', () => {
    const fake = install()
    const session = run()

    session.start()

    expect(fake.starts).toBe(1)
    expect(fake.continuous).toBe(true)
    expect(fake.interimResults).toBe(true)
    expect(fake.lang).toBe('id-ID')
  })

  it('asks a phone for one phrase per session, because it ignores continuous', () => {
    stubCoarsePointer(true)
    const fake = install()
    const session = run()

    session.start()

    expect(fake.continuous).toBe(false)
    expect(fake.starts).toBe(1)
  })

  it('reports a voice starting and stopping, which is all a phone meter gets', () => {
    const fake = install()
    const session = run()

    session.start()
    fake.fire('speechstart')
    fake.fire('speechend')

    expect(session.speech).toEqual([true, false])
  })

  it('drops the pulse when the session ends, whichever way', () => {
    const fake = install()
    const session = run()

    session.start()
    fake.fire('speechstart')
    fake.refuses('no-speech')

    expect(session.speech).toEqual([true, false])
    expect(session.ends).toEqual([{ kind: 'silence' }])
  })

  it('hands over the words as they arrive, interim ones included', () => {
    const fake = install()
    const session = run()

    session.start()
    fake.says('25k ', false)
    fake.says('25k coffee', true)

    expect(session.heard).toEqual([
      { text: '25k ', final: false },
      { text: '25k coffee', final: true },
    ])
    expect(session.ends).toEqual([])
  })

  it('reports a pause as a pause, not as a failure', () => {
    const fake = install()
    const session = run()

    session.start()
    fake.refuses('no-speech')

    expect(session.ends).toEqual([{ kind: 'silence' }])
  })

  it('reports the end of a session the browser closed on its own', () => {
    const fake = install()
    const session = run()

    session.start()
    fake.refuses('aborted')

    expect(session.ends).toEqual([{ kind: 'ended' }])
  })

  it.each([
    ['not-allowed', 'blocked'],
    ['service-not-allowed', 'blocked'],
    ['audio-capture', 'no-mic'],
    ['network', 'offline'],
  ] as const)('names %s as %s', (reason, failure) => {
    const fake = install()
    const session = run()

    session.start()
    fake.refuses(reason)

    expect(session.ends).toEqual([{ kind: 'failed', failure }])
  })

  it('calls itself stopped when the person stops it', () => {
    const fake = install()
    const session = run()

    const started = session.start()
    started?.stop()

    expect(fake.stops).toBe(1)
    expect(session.ends).toEqual([{ kind: 'stopped' }])
  })

  it('ends exactly once, whichever way it ended', () => {
    const fake = install()
    const session = run()

    const started = session.start()
    fake.refuses('not-allowed')
    started?.abort()

    expect(session.ends).toHaveLength(1)
  })
})
