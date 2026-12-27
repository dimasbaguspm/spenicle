import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  BookOpen,
  ChartLine,
  Download,
  Inbox,
  Layers,
  MessageCircle,
  Palette,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Search,
  SlidersHorizontal,
  Upload,
  Wallet,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AppearanceTile } from '@/features/appearance'
import { Button } from '@/shared/ui/primitives/button'
import { CommandPalette, type PaletteItem } from '@/shared/ui/primitives/command-palette'
import { useEntries } from '@/features/ledger/queries'
import {
  accountGlyph,
  entryGlyph,
  payeeGlyph,
  payeeIndex,
  type GlyphSpec,
} from '@/features/ledger/model/entry-appearance'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePayees } from '@/features/payees/queries'
import { deeplink } from '@/shared/lib/deeplink'
import { setPaletteOpener } from '@/shared/lib/palette'
import { entryQuery } from '@/features/ledger/model/filters'
import { entryRow } from '@/features/ledger/model/row'
import { useMoney } from '@/shared/hooks/use-money'
import type { AccountIndex } from '@/shared/lib/account'
import { accountIndex, accountKindLabel } from '@/shared/lib/account'

/** The screens and quick actions a person jumps to by name, in the order they think of them. */
const screens = [
  { key: 'screen:/ledger', label: 'nav.register', hint: 'palette.hintLedger', Icon: BookOpen },
  {
    key: 'screen:/ledger/new',
    label: 'dashboard.newEntry',
    hint: 'palette.hintNewEntry',
    Icon: Plus,
  },
  {
    key: 'screen:/manage/accounts/new',
    label: 'account.list.newAccount',
    hint: 'palette.hintNewAccount',
    Icon: Wallet,
  },
  {
    key: 'screen:/assistant',
    label: 'nav.assistant',
    hint: 'palette.hintAssistant',
    Icon: MessageCircle,
  },
  {
    key: 'screen:/analytics',
    label: 'analytics.crumb',
    hint: 'palette.hintAnalytics',
    Icon: ChartLine,
  },
  {
    key: 'screen:/manage/captures',
    label: 'capture.captures',
    hint: 'palette.hintCaptures',
    Icon: Inbox,
  },
  {
    key: 'screen:/manage/imports',
    label: 'import.crumb',
    hint: 'palette.hintImports',
    Icon: Upload,
  },
  {
    key: 'screen:/manage/exports',
    label: 'export.crumb',
    hint: 'palette.hintExports',
    Icon: Download,
  },
  {
    key: 'screen:/manage/recurring',
    label: 'recurring.crumb',
    hint: 'palette.hintRecurring',
    Icon: Repeat,
  },
  {
    key: 'screen:/manage/rules',
    label: 'rule.crumb',
    hint: 'palette.hintRules',
    Icon: SlidersHorizontal,
  },
  {
    key: 'screen:/manage/budgets',
    label: 'budget.crumb',
    hint: 'palette.hintBudgets',
    Icon: PiggyBank,
  },
  {
    key: 'screen:/manage/activity',
    label: 'settings.activity.crumb',
    hint: 'palette.hintActivity',
    Icon: Receipt,
  },
  { key: 'screen:/manage', label: 'nav.manage', hint: 'palette.hintManage', Icon: Layers },
  {
    key: 'screen:/manage/appearance',
    label: 'manage.items.appearance',
    hint: 'palette.hintAppearance',
    Icon: Palette,
  },
] as const

function appleKeyboard(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform)
}

/**
 * ⌘K. The list is built from what the instance already holds — screens, accounts, categories,
 * payees and the newest entries — and every row is a key this file knows how to open, so the
 * palette itself stays a dumb list of names. `Ctrl+K` answers too, for a machine without a
 * command key.
 */
function glyphIcon(glyph: GlyphSpec | undefined) {
  return glyph === undefined ? undefined : (
    <AppearanceTile value={glyph.value} name={glyph.name} size="xs" />
  )
}

export function CommandPaletteHost() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const meta = useMeta()
  const [open, setOpen] = useState(false)
  const payees = usePayees({}, open)
  const money = useMoney()
  const shortcut = appleKeyboard() ? '⌘K' : 'Ctrl K'

  const accounts = useMemo(() => meta.data?.accounts ?? [], [meta.data])
  const index: AccountIndex = useMemo(() => accountIndex(accounts), [accounts])
  const payeesByRef = useMemo(() => payeeIndex(payees.data?.payees ?? []), [payees.data?.payees])
  const recent = useEntries(entryQuery({}, 6), open)

  const items = useMemo<PaletteItem[]>(() => {
    const rows = (recent.data?.entries ?? []).map((entry) => {
      const row = entryRow(entry, index, money.scale)

      return {
        key: `entry:${row.ref}`,
        label: row.title,
        group: t('palette.entries'),
        hint: row.day,
        icon: glyphIcon(entryGlyph(entry, index, payeesByRef)),
      }
    })

    return [
      ...screens.map((screen) => ({
        key: screen.key,
        label: t(screen.label as never),
        group: t('palette.screens'),
        hint: t(screen.hint as never),
        icon: <screen.Icon className="size-3.5" aria-hidden="true" strokeWidth={1.75} />,
      })),
      ...accounts.map((account) => ({
        key: `account:${account.ref}`,
        label: account.name,
        group: t('palette.accounts'),
        hint: accountKindLabel(account.kind, t),
        icon: glyphIcon(accountGlyph(account)),
      })),
      ...(payees.data?.payees ?? []).map((payee) => ({
        key: `payee:${payee.ref}`,
        label: payee.name,
        group: t('palette.payees'),
        hint: t('payee.list.singular'),
        icon: glyphIcon(payeeGlyph(payee)),
      })),
      ...rows,
    ]
  }, [accounts, payees.data?.payees, recent.data?.entries, index, money.scale, payeesByRef, t])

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

  useEffect(() => {
    // the panel in the thumb bar has no room for a trigger of its own, so the palette registers
    // where it can be opened from: one function, replaced when this host unmounts
    setPaletteOpener(() => {
      setOpen(true)
    })

    return () => {
      setPaletteOpener(undefined)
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
        <Button
          tone="ghost"
          size="sm"
          className="text-text-muted gap-2"
          aria-keyshortcuts="Meta+K Control+K"
        >
          <Search className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          {t('palette.search')}
          <kbd className="border-border text-text-faint ml-1 rounded border px-1 py-0.5 font-mono text-[0.625rem] leading-none">
            {shortcut}
          </kbd>
        </Button>
      }
    />
  )
}
