import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Search } from 'lucide-react'

import { Button } from '@/components/primitives/button'
import { CommandPalette, type PaletteItem } from '@/components/primitives/command-palette'
import { useEntries } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees } from '@/hooks/queries/use-payees'
import { deeplink } from '@/lib/deeplink'
import { entryQuery } from '@/modules/entry/filters'
import { entryRow } from '@/modules/entry/row'
import { useMoney } from '@/hooks/use-money'
import type { AccountIndex } from '@/lib/account'
import { accountIndex } from '@/lib/account'

/** The screens a person jumps to by name, in the order they think of them. */
const screens = [
  { key: 'screen:/ledger', label: 'Register', group: 'Screens', hint: 'every entry' },
  { key: 'screen:/ledger/new', label: 'New entry', group: 'Screens', hint: 'write one' },
  { key: 'screen:/analytics', label: 'Analytics', group: 'Screens', hint: 'the year in view' },
  { key: 'screen:/manage/captures', label: 'Captures', group: 'Screens', hint: 'the queue' },
  { key: 'screen:/manage/imports', label: 'Imports', group: 'Screens', hint: 'statements' },
  { key: 'screen:/manage/exports', label: 'Exports', group: 'Screens', hint: 'jobs' },
  { key: 'screen:/manage/recurring', label: 'Recurring', group: 'Screens', hint: 'the schedule' },
  { key: 'screen:/manage/rules', label: 'Rules', group: 'Screens', hint: 'filing' },
  { key: 'screen:/settings/activity', label: 'Activity', group: 'Screens', hint: 'the journal' },
] as const

/**
 * ⌘K. The list is built from what the instance already holds — screens, accounts, categories,
 * payees and the newest entries — and every row is a key this file knows how to open, so the
 * palette itself stays a dumb list of names. `Ctrl+K` answers too, for a machine without a
 * command key.
 */
export function CommandPaletteHost() {
  const navigate = useNavigate()
  const meta = useMeta()
  const payees = usePayees()
  const money = useMoney()
  const [open, setOpen] = useState(false)

  const accounts = useMemo(() => meta.data?.accounts ?? [], [meta.data])
  const index: AccountIndex = useMemo(() => accountIndex(accounts), [accounts])
  const recent = useEntries(entryQuery({}, 6))

  const items = useMemo<PaletteItem[]>(() => {
    const rows = (recent.data?.entries ?? []).map((entry) => {
      const row = entryRow(entry, index, money.scale)

      return { key: `entry:${row.ref}`, label: row.title, group: 'Entries', hint: row.day }
    })

    return [
      ...screens.map((screen) => ({
        key: screen.key,
        label: screen.label,
        group: screen.group,
        hint: screen.hint,
      })),
      ...accounts.map((account) => ({
        key: `account:${account.ref}`,
        label: account.name,
        group: 'Accounts',
        hint: account.kind,
      })),
      ...(payees.data?.payees ?? []).map((payee) => ({
        key: `payee:${payee.ref}`,
        label: payee.name,
        group: 'Payees',
        hint: 'payee',
      })),
      ...rows,
    ]
  }, [accounts, payees.data?.payees, recent.data?.entries, index, money.scale])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }

    window.addEventListener('keydown', onKey)

    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const pick = (key: string) => {
    const [kind = '', ref = ''] = key.split(':')

    if (kind === 'screen') {
      void navigate({ to: ref })
      return
    }

    if (kind === 'account') {
      void navigate(deeplink.account(ref))
      return
    }

    if (kind === 'payee') {
      void navigate(deeplink.payee(ref))
      return
    }

    void navigate(deeplink.entry(ref))
  }

  return (
    <CommandPalette
      items={items}
      open={open}
      onOpenChange={setOpen}
      onPick={pick}
      trigger={
        <Button tone="ghost" size="sm" className="text-text-muted gap-2">
          <Search className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          Search
          <kbd className="border-border text-text-faint ml-1 rounded border px-1 py-0.5 font-mono text-[0.625rem] leading-none">
            ⌘K
          </kbd>
        </Button>
      }
    />
  )
}
