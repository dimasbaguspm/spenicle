import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { useCreateAccount } from '@/features/accounts'
import { useCreatePayee } from '@/features/payees'
import { PresetPicker } from '../components/preset-picker'
import { presetGroups, type Outcome, type Preset } from '../model/presets'
import { useWelcomeCopy } from '../copy'
import { useApp } from '@/app/providers'

/**
 * The first screen after the claim wizard: four words that the whole app is built from, and a
 * starter catalogue written for the shops and wallets a person here actually uses. Nothing is
 * created until it is ticked, the rows are made one by one so a duplicate is skipped rather than
 * failing the batch, and every outcome is shown.
 */
export function WelcomePage() {
  const { t } = useTranslation()
  const copy = useWelcomeCopy()
  const { bootstrap } = useApp()
  const createAccount = useCreateAccount()
  const createPayee = useCreatePayee()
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

  const selected = presetGroups
    .flatMap((group) => group.rows)
    .filter((preset) => chosen.has(preset.name))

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

  const create = async () => {
    setRunning(true)

    const results = await Promise.all(
      selected.map((preset) => write(preset, bootstrap.base_currency)),
    )
    const next: Record<string, Outcome> = {}

    selected.forEach((preset, index) => {
      next[preset.name] = results[index] ?? 'failed'
    })

    setOutcomes(next)
    setRunning(false)
  }

  const write = async (preset: Preset, currency: string): Promise<Outcome> => {
    try {
      if (preset.kind === 'payee') {
        await createPayee.mutateAsync({ name: preset.name })
      } else {
        await createAccount.mutateAsync({ name: preset.name, kind: preset.kind, currency })
      }

      return 'created'
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : ''

      return message.includes('duplicate') ? 'existed' : 'failed'
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <PresetPicker groups={presetGroups} chosen={chosen} outcomes={outcomes} onToggle={toggle} />

      <div className="flex flex-wrap items-center gap-2">
        <Button loading={running} onClick={() => void create()}>
          {t('welcome.create')}
        </Button>
        <Link to="/dashboard" className={buttonStyles({ tone: 'ghost', size: 'md' })}>
          {t('welcome.skip')}
        </Link>
      </div>
    </div>
  )
}
