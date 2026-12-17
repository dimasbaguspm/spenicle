import { render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'

import { VoicePanel } from './voice-panel'

type Session = {
  listening: boolean
  line: string
}

let session: Session = { listening: false, line: '' }

/** The stage's own controls change nothing here: the session above is the whole input. */
const nothing = () => {
  /* nothing to do */
}

vi.mock('../model/dictation-session', () => ({
  useDictation: () => ({
    phase: session.listening ? 'listening' : 'idle',
    line: session.line,
    tried: false,
    levels: [],
    metered: false,
    speaking: false,
    listening: session.listening,
    start: nothing,
    stop: nothing,
  }),
}))

vi.mock('@/app/providers', () => ({ useLocale: () => ({ language: 'en' }) }))

const draw = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <VoicePanel currency="IDR" onSwap={nothing} onSend={nothing} />
    </I18nextProvider>,
  )

const leaving = () => document.querySelectorAll('.word-out')

describe('VoicePanel', () => {
  beforeEach(() => {
    session = { listening: false, line: '' }
  })

  it('hands one sentence over to the next, both on screen for the length of the crossfade', async () => {
    const { rerender } = draw()

    expect(leaving()).toHaveLength(0)

    session = { listening: true, line: '' }
    rerender(
      <I18nextProvider i18n={i18n}>
        <VoicePanel currency="IDR" onSwap={nothing} onSend={nothing} />
      </I18nextProvider>,
    )

    expect(leaving().length).toBeGreaterThan(0)
    expect(leaving()[0]).toHaveAttribute('aria-hidden', 'true')

    await waitFor(() => {
      expect(leaving()).toHaveLength(0)
    })
  })

  it('writes an arrived word into the sentence instead of restarting it', () => {
    session = { listening: true, line: 'kopi' }

    draw()

    expect(screen.getByText('kopi')).toBeInTheDocument()
    expect(leaving()).toHaveLength(0)
  })
})
