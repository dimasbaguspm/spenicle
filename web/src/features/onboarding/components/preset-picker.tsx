import { Check, ChevronDown, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import type { Outcome, PresetGroup } from '../model/presets'

/**
 * The starter catalogue as the last wizard step shows it: one plate per group with ticked pills.
 * Only the starters are open until someone asks for the whole list; rows already in the ledger are
 * marked and left alone. Creating is the route's job.
 */
export function PresetPicker({
  groups,
  chosen,
  outcomes,
  existing,
  onToggle,
}: {
  groups: readonly PresetGroup[]
  chosen: ReadonlySet<string>
  outcomes: Readonly<Record<string, Outcome>>
  /** lowercase names already in the ledger from setup */
  existing?: ReadonlySet<string> | undefined
  onToggle: (name: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set())

  const toggleOpen = (key: string) => {
    setOpen((previous) => {
      const next = new Set(previous)

      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }

      return next
    })
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {groups.map((group) => {
        const expanded = open.has(group.key)
        const visible = group.rows.filter(
          (preset) =>
            expanded ||
            preset.starter ||
            chosen.has(preset.name) ||
            existing?.has(preset.name.toLowerCase()) === true,
        )
        const hasMore = group.rows.length > group.rows.filter((preset) => preset.starter).length

        return (
          <section
            key={group.key}
            className="border-border bg-surface-sunken/25 flex flex-col gap-3 rounded-lg border p-4"
          >
            <PanelHead eyebrow={t(group.hintKey)} title={t(group.titleKey)} />
            <div className="flex flex-wrap gap-2">
              {visible.map((preset) => {
                const already = existing?.has(preset.name.toLowerCase()) === true
                const active = !already && chosen.has(preset.name)
                const outcome = outcomes[preset.name]
                const failed = outcome === 'failed'
                const state =
                  outcome === 'created'
                    ? t('welcome.added')
                    : outcome === 'existed'
                      ? t('welcome.existed')
                      : outcome === 'failed'
                        ? t('welcome.failed')
                        : already
                          ? t('welcome.existed')
                          : undefined
                const done = already || outcome === 'created' || outcome === 'existed'

                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={active}
                    disabled={done}
                    onClick={() => {
                      onToggle(preset.name)
                    }}
                    className={cn(
                      'focus-visible:ring-ui-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none sm:min-h-9',
                      done
                        ? 'border-border/70 text-text-faint cursor-default'
                        : active
                          ? 'border-accent bg-primary-soft text-text'
                          : 'border-border text-text-muted hover:border-border-strong hover:text-text',
                      failed && 'border-danger/50 text-danger',
                    )}
                  >
                    {done || active ? (
                      <Check className="size-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
                    ) : (
                      <Plus className="size-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
                    )}
                    <span>{preset.name}</span>
                    {state === undefined ? null : (
                      <Text
                        as="span"
                        tone="caption"
                        className={failed ? 'text-danger' : 'text-text-faint'}
                      >
                        {state}
                      </Text>
                    )}
                  </button>
                )
              })}
            </div>

            {hasMore ? (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => {
                  toggleOpen(group.key)
                }}
                className="text-text-muted hover:text-text focus-visible:ring-ui-focus-ring mt-auto inline-flex w-fit items-center gap-1 rounded text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                {expanded
                  ? t('onboarding.start.showFewer')
                  : t('onboarding.start.showAll', { count: group.rows.length })}
                <ChevronDown
                  className={cn('size-3.5 transition-transform', expanded && 'rotate-180')}
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
              </button>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}
