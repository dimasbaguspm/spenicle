import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useCreateAccount } from '@/features/accounts'
import { useCreatePayee } from '@/features/payees'
import { useMeta } from '@/shared/hooks/use-meta'
import { useApp } from '@/app/providers'

import { CaptureStep } from '../components/capture-step'
import { ModelStep } from '../components/model-step'
import { StartStep } from '../components/start-step'
import { WizardFrame } from '../components/wizard-frame'
import { WorldStep } from '../components/world-step'
import { presetGroups, type Outcome, type Preset } from '../model/presets'
import {
  wizardSearchFor,
  wizardStepIndex,
  wizardStepOf,
  wizardSteps,
  type WizardStep,
} from '../model/wizard'

/**
 * The first-run tour after setup: four stops that teach the mental model, the capture loop, the
 * full feature map and the starter pack. Progress lives in the URL so Back and refresh keep the
 * place; finishing (or skipping) lands on the dashboard and the tour can be replayed from Settings.
 */
export function WelcomePage() {
  const { t } = useTranslation()
  const search = useSearch({ from: '/welcome' })
  const navigate = useNavigate({ from: '/welcome' })
  const { bootstrap } = useApp()
  const meta = useMeta()
  const createAccount = useCreateAccount()
  const createPayee = useCreatePayee()

  const at = wizardStepOf(search)
  const index = wizardStepIndex(at)
  const last = index === wizardSteps.length - 1

  const [chosen, setChosen] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        presetGroups
          .flatMap((group) => group.rows.filter((row) => row.starter))
          .map((row) => row.name),
      ),
  )
  const [outcomes, setOutcomes] = useState<Readonly<Record<string, Outcome>>>({})
  const [running, setRunning] = useState(false)

  const existing = new Set(
    [
      ...(meta.data?.accounts ?? []).map((account) => account.name),
      ...(meta.data?.payees ?? []).map((payee) => payee.name),
    ].map((name) => name.trim().toLowerCase()),
  )
  const allPresets = presetGroups.flatMap((group) => group.rows)
  const selected = allPresets.filter(
    (preset) => chosen.has(preset.name) && !existing.has(preset.name.toLowerCase()),
  )
  const pending = selected.filter(
    (preset) => outcomes[preset.name] !== 'created' && outcomes[preset.name] !== 'existed',
  )

  const toggle = (name: string) => {
    setChosen((previous) => {
      const next = new Set(previous)

      if (next.has(name)) {
        next.delete(name)
      } else {
        next.add(name)
      }

      return next
    })
  }

  const write = async (preset: Preset): Promise<Outcome> => {
    try {
      if (preset.kind === 'payee') {
        await createPayee.mutateAsync({ name: preset.name })
      } else {
        await createAccount.mutateAsync({
          name: preset.name,
          kind: preset.kind,
          currency: bootstrap.base_currency,
        })
      }

      return 'created'
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : ''

      return message.includes('duplicate') ? 'existed' : 'failed'
    }
  }

  const writeSelected = async (presets: readonly Preset[]): Promise<boolean> => {
    if (presets.length === 0) {
      return true
    }

    setRunning(true)
    const results = await Promise.all(presets.map((preset) => write(preset)))
    const next: Record<string, Outcome> = { ...outcomes }

    presets.forEach((preset, position) => {
      next[preset.name] = results[position] ?? 'failed'
    })
    setOutcomes(next)
    setRunning(false)

    return results.every((result) => result !== 'failed')
  }

  const go = (next: WizardStep) => {
    window.scrollTo(0, 0)
    void navigate({ to: '/welcome', search: wizardSearchFor(next) })
  }

  const finish = async () => {
    if (await writeSelected(pending)) {
      void navigate({ to: '/dashboard' })
    }
  }

  const primaryLabel = last
    ? pending.length > 0
      ? t('onboarding.finishWithAdd')
      : t('onboarding.finish')
    : t('common.continue')

  return (
    <WizardFrame
      step={at}
      onPrimary={() => {
        if (last) {
          void finish()

          return
        }

        const next = wizardSteps[index + 1]

        if (next !== undefined) {
          go(next)
        }
      }}
      primaryLabel={primaryLabel}
      primaryLoading={running}
      onBack={
        index === 0
          ? undefined
          : () => {
              const previous = wizardSteps[index - 1]

              if (previous !== undefined) {
                go(previous)
              }
            }
      }
    >
      {at === 'basics' ? <ModelStep /> : null}
      {at === 'capture' ? <CaptureStep /> : null}
      {at === 'world' ? <WorldStep /> : null}
      {at === 'start' ? (
        <StartStep
          chosen={chosen}
          outcomes={outcomes}
          existing={existing}
          running={running}
          onToggle={toggle}
          onAdd={() => {
            void writeSelected(pending)
          }}
        />
      ) : null}
    </WizardFrame>
  )
}
