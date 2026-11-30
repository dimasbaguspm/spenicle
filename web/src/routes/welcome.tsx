import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { List, ListItem } from '@/components/primitives/list'
import { Button } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useCreateAccount } from '@/hooks/queries/use-accounts'
import { useCreatePayee } from '@/hooks/queries/use-payees'
import { cn } from '@/lib/cn'
import { presetGroups, type Preset } from '@/modules'
import { useApp } from '@/providers'

type Outcome = 'pending' | 'created' | 'existed' | 'failed'

/**
 * The first screen after the claim wizard: four words that the whole app is built from, and a
 * starter catalogue written for the shops and wallets a person here actually uses. Nothing is
 * created until it is ticked, the rows are made one by one so a duplicate is skipped rather than
 * failing the batch, and every outcome is shown.
 */
export function WelcomePage() {
  const navigate = useNavigate()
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

  const done = Object.keys(outcomes).length > 0 && !running

  return (
    <div className="space-y-6">
      <PageHeader
        items={[{ label: 'Home', to: '/dashboard' }, { label: 'Welcome' }]}
        title="Four words, then you are set"
        subtitle="Everything here is a name you can change later: an account is where money sits, a category is what it was for, a payee is who it went to, and an entry is the record that ties them together."
        action={
          <Button tone="quiet" size="sm" onClick={() => void navigate({ to: '/dashboard' })}>
            Skip for now
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { word: 'Account', says: 'BCA, Cash, GoPay. Where the money sits.' },
          { word: 'Category', says: 'Makan & Minum, Transport. What it was for.' },
          { word: 'Payee', says: 'Indomaret, Gojek. Who it went to.' },
          { word: 'Entry', says: 'Two sides, one amount. What actually happened.' },
        ].map((card) => (
          <Panel key={card.word}>
            <div className="space-y-1 p-4 sm:p-5">
              <Text as="p" tone="caption" decoration="uppercase" className="text-text-faint">
                {card.word}
              </Text>
              <Text as="p" tone="body" className="text-sm">
                {card.says}
              </Text>
            </div>
          </Panel>
        ))}
      </div>

      {presetGroups.map((group) => (
        <Panel key={group.key}>
          <div className="p-4 sm:p-6">
            <PanelHead eyebrow={group.hint} title={group.title} />
            <List className="mt-3 flex flex-wrap gap-2">
              {group.rows.map((preset) => {
                const outcome = outcomes[preset.name]

                return (
                  <ListItem key={preset.name}>
                    <button
                      type="button"
                      aria-pressed={chosen.has(preset.name)}
                      onClick={() => {
                        toggle(preset.name)
                      }}
                      className={cn(
                        'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors',
                        chosen.has(preset.name)
                          ? 'border-accent text-text'
                          : 'border-border text-text-muted hover:bg-surface-raised/60',
                      )}
                    >
                      <span>{preset.name}</span>
                      {outcome === undefined || outcome === 'pending' ? null : (
                        <Text as="span" tone="caption" className="text-text-faint">
                          {outcome === 'created'
                            ? 'added'
                            : outcome === 'existed'
                              ? 'already there'
                              : 'failed'}
                        </Text>
                      )}
                    </button>
                  </ListItem>
                )
              })}
            </List>
          </div>
        </Panel>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          tone="primary"
          loading={running}
          onClick={() => {
            void create()
          }}
        >
          {selected.length === 0
            ? 'Pick something first'
            : `Create ${String(selected.length)} rows`}
        </Button>
        {done ? (
          <Button
            tone="quiet"
            onClick={() => {
              void navigate({ to: '/dashboard' })
            }}
          >
            Go to the register
          </Button>
        ) : null}
        {done ? (
          <Text as="p" tone="caption" className="text-text-muted">
            {String(Object.values(outcomes).filter((outcome) => outcome === 'created').length)}{' '}
            added,{' '}
            {String(Object.values(outcomes).filter((outcome) => outcome === 'existed').length)}{' '}
            already there,{' '}
            {String(Object.values(outcomes).filter((outcome) => outcome === 'failed').length)}{' '}
            failed.
          </Text>
        ) : null}
      </div>
    </div>
  )
}
