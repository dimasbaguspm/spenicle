import { Mic } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/primitives/button'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { TextAreaInput } from '@/components/primitives/text-area-input'
import { Field } from '@/components/primitives/field'
import {
  canDictate,
  dictate,
  dictationLocale,
  languageName,
  type Dictation,
} from '@/modules/capture/dictation'

export function VoicePanel({
  currency,
  pending,
  error,
  onQueue,
}: {
  /** the ledger's currency is the only signal an instance gives about who is talking */
  currency: string
  pending: boolean
  error: string | undefined
  onQueue: (text: string) => void
}) {
  const [line, setLine] = useState('')
  const [listening, setListening] = useState(false)
  // the ledger's currency is the only signal an instance gives about who is talking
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

  const queue = () => {
    onQueue(line.trim())
  }

  return (
    <Panel>
      <form
        className="space-y-4 p-5 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault()
          queue()
        }}
      >
        <Field label="Say it">
          <TextAreaInput
            rows={4}
            value={line}
            placeholder="25k coffee at the corner shop"
            readOnly
            onChange={() => {
              // the recogniser owns this text: a keyboard edit would disagree with what was said
            }}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-3">
          {canDictate() ? (
            <Button
              tone={listening ? 'danger' : 'quiet'}
              aria-pressed={listening}
              onClick={listening ? stop : start}
            >
              {listening ? (
                <>
                  <span className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        className="listening-bar bg-current w-0.5 rounded-full"
                        style={{ animationDelay: `${String(bar * 110)}ms` }}
                      />
                    ))}
                  </span>
                  Stop
                </>
              ) : (
                <>
                  <Mic className="size-4" aria-hidden="true" strokeWidth={1.75} />
                  Record
                </>
              )}
            </Button>
          ) : null}

          {canDictate() ? (
            <Text as="p" tone="caption" className="text-text-muted">
              {listening
                ? `Listening in ${languageName(locale)}`
                : `Speech: ${languageName(locale)}`}
            </Text>
          ) : null}

          <Button type="submit" loading={pending} disabled={line.trim().length < 3}>
            {pending ? 'Queueing' : 'Queue it'}
          </Button>
        </div>

        {error === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {error}
          </Text>
        )}
      </form>
    </Panel>
  )
}
