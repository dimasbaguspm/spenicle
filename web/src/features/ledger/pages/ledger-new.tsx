import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BreakpointDesktop, useDesktop } from '@/shared/ui/primitives/breakpoint'
import { Button } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Text } from '@/shared/ui/primitives/text'
import { useApiError } from '@/shared/hooks/use-api-error'
import { CaptureEntryPage, useQueueCapture, type CaptureUpload } from '@/features/captures'
import { useMeta } from '@/shared/hooks/use-meta'
import { useSettings } from '@/features/settings'
import { useApp } from '@/app/providers'
import { useMoney } from '@/shared/hooks/use-money'
import { PhotoPanel } from '../components/photo-panel'
import { ManualEntry } from '../components/manual-entry'
import { IntakeProgress } from '../components/intake-progress'
import { IntakeChooser, type Mode } from '../components/intake-chooser'
import { useNewEntryCopy } from '../copy'
import { VoicePanel } from '../components/voice-panel'

/**
 * Three ways in, and a fourth that is not built yet. The list is the screen: typing posts an entry
 * now, a photo or a statement and a dictated line go to the intake queue where a person reviews
 * them, and voice is a text box with the keyboard's own dictation behind it until a transcription
 * rail exists. Nothing here writes a ledger entry on its own except the form.
 */

/**
 * A desk opens the form and keeps the three intakes in a rail beside it, so switching is one click
 * and never a page change. A phone has no room for both: it asks which way in first, big enough to
 * hit with a thumb, and the chosen intake replaces the question. The choice lives in the URL either
 * way, so a camera shortcut is still one link — and Swap walks the three in a circle, so a phone
 * changes method without changing screen and the chooser is never behind a dead end.
 */
type Handoff = {
  kind: 'photo' | 'voice'
  /** what was handed over, kept so a failure re-sends the same file and not a second photograph */
  body: CaptureUpload
}

export function NewEntryPage() {
  const { mode, capture } = useSearch({ from: '/ledger/new' })

  if (capture !== undefined) {
    return <CaptureEntryPage captureRef={capture} />
  }

  return <NewEntryComposer mode={mode} />
}

function NewEntryComposer({ mode }: { mode: Mode }) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useNewEntryCopy()
  const navigate = useNavigate({ from: '/ledger/new' })
  const meta = useMeta()
  const desktop = useDesktop()
  const money = useMoney()
  const settings = useSettings()
  const app = useApp()
  const intake = useQueueCapture()
  const [sent, setSent] = useState<Handoff>()

  const active: Mode = mode === 'choose' && desktop ? 'manual' : mode
  // the lens and the microphone own the whole viewport on every screen; header and rail step out
  const immersive = active === 'photo' || active === 'voice'
  const maxBytes = app.bootstrap.artifact_max_bytes ?? 0
  const extractionEnabled = settings.data?.extraction_enabled === true

  // a replace keeps the history one step long: Back returns to the ledger, not to the previous
  // method, because changing method is not a place a person wants to go back to
  const pick = (next: Mode) => {
    void navigate({ to: '/ledger/new', search: { mode: next }, replace: true })
  }

  const hand = (kind: Handoff['kind'], body: CaptureUpload) => {
    setSent({ kind, body })
    intake.mutate(body, {
      onSuccess: (capture) => {
        void navigate({ to: '/manage/captures/$ref', params: { ref: capture.ref } })
      },
    })
  }

  // the intake we came from is the screen to go back to: the file is still in hand, so one tap
  // resends it instead of making someone take a second photograph of the same receipt
  const back = () => {
    intake.reset()
    setSent(undefined)
  }

  return (
    <div className="space-y-6">
      {immersive ? null : <PageHeader {...copy} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="min-w-0 space-y-3">
          {mode === 'choose' || desktop || immersive ? null : (
            <Button
              tone="quiet"
              size="sm"
              onClick={() => {
                pick('choose')
              }}
            >
              {t('entry.intake.anotherWay')}
            </Button>
          )}

          {active === 'choose' ? <IntakeChooser active={active} onPick={pick} big /> : null}

          {active === 'manual' ? (
            <ManualEntry
              accounts={meta.data?.accounts ?? []}
              payees={meta.data?.payees ?? []}
              ready={meta.isSuccess}
            />
          ) : null}

          {active === 'photo' ? (
            sent?.kind === 'photo' ? (
              <IntakeProgress
                kind="photo"
                error={intake.error === null ? undefined : apiError(intake.error)}
                onRetry={() => {
                  hand(sent.kind, sent.body)
                }}
                onBack={back}
              />
            ) : (
              <PhotoPanel
                maxBytes={maxBytes}
                extractionEnabled={extractionEnabled}
                onSwap={pick}
                onSend={(file) => {
                  hand('photo', {
                    file,
                    kind: file.type.startsWith('image/') ? 'image' : 'statement',
                  })
                }}
              />
            )
          ) : null}

          {active === 'voice' ? (
            sent?.kind === 'voice' ? (
              <IntakeProgress
                kind="voice"
                error={intake.error === null ? undefined : apiError(intake.error)}
                onRetry={() => {
                  hand(sent.kind, sent.body)
                }}
                onBack={back}
              />
            ) : (
              <VoicePanel
                currency={money.scale.currency}
                onSwap={pick}
                onSend={(text) => {
                  hand('voice', { kind: 'manual', rawText: text })
                }}
              />
            )
          ) : null}
        </div>

        {immersive ? null : (
          <BreakpointDesktop>
            <div className="space-y-2">
              <Text
                as="p"
                tone="caption"
                decoration="uppercase"
                className="text-text-faint tracking-[0.14em]"
              >
                {t('credential.anotherWay')}
              </Text>
              <IntakeChooser active={active} onPick={pick} />
            </div>
          </BreakpointDesktop>
        )}
      </div>
    </div>
  )
}
