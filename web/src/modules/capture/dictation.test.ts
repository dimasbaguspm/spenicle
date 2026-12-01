import { afterEach, describe, expect, it } from 'vitest'

import {
  canDictate,
  dictate,
  dictationLocale,
  dictationSupport,
  languageName,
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

afterEach(() => {
  uninstall()
})

/** What one session said while it ran. */
const run = () => {
  const heard: { text: string; final: boolean }[] = []
  const ends: DictationEnd[] = []

  return {
    heard,
    ends,
    start: (): ReturnType<typeof dictate> =>
      dictate({
        locale: 'id-ID',
        onText: (text, final) => {
          heard.push({ text, final })
        },
        onEnd: (end) => {
          ends.push(end)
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

describe('dictationLocale', () => {
  it('listens for the language a currency implies', () => {
    expect(dictationLocale('IDR')).toBe('id-ID')
    expect(dictationLocale('usd')).toBe('en-US')
  })

  it('falls back to the browser when the currency names no language', () => {
    expect(dictationLocale('EUR')).toBe(navigator.language === '' ? 'en-US' : navigator.language)
  })

  it("names a language in the reader's own words", () => {
    expect(languageName('id-ID')).toMatch(/indonesia/i)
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
