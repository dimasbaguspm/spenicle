import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import { BookOpen, ChartLine, Home, Layers } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Brand } from '@/app/layouts/brand'
import { ShellAtmosphere } from '@/app/layouts/atmosphere'
import { ShellFooter } from '@/app/layouts/footer'
import { IntakeFab } from '@/app/layouts/private-shell/intake-fab'
import { BalanceVisibilityToggle } from '@/shared/ui/primitives/balance-visibility-toggle'
import { CommandPaletteHost, useBalanceVisibility } from '@/app/providers'
import { MoneyProvider } from '@/app/providers/money-provider'
import { cn } from '@/shared/lib/cn'

/** The four screens the desk nav carries; everything else is one click from Manage. */
const deskSections = [
  { to: '/dashboard', key: 'nav.home' },
  { to: '/ledger', key: 'nav.register' },
  { to: '/analytics', key: 'nav.analytics' },
  { to: '/manage', key: 'nav.manage' },
] as const

/** The thumb bar: home, the register, the plus, analytics and Manage. */
const thumbSections = [
  { to: '/dashboard', labelKey: 'nav.home', Icon: Home, prefix: false },
  { to: '/ledger', labelKey: 'nav.register', Icon: BookOpen, prefix: true },
  { to: '/analytics', labelKey: 'nav.analytics', Icon: ChartLine, prefix: true },
  { to: '/manage', labelKey: 'nav.manage', Icon: Layers, prefix: true },
] as const

type ThumbSection = (typeof thumbSections)[number]

// one centered column spans the chrome and content, with the atmosphere filling the viewport behind it
const shellWidth = 'mx-auto w-full max-w-7xl px-4 sm:px-8'

const tab =
  'relative flex h-full shrink-0 items-center text-sm text-text-faint transition-colors hover:text-text'

/**
 * Where the reader is, said once: the accent under the word and in it. A subpage lights its
 * section, because "Manage, then accounts" is one place and the header is the map of places.
 */
const activeTab =
  'ui-tab-active text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-accent'

const thumbItem = 'flex items-center justify-center py-4'

/**
 * The signed-in shell. From `lg` a header carries the working sections and the two actions;
 * below `lg` there is no header at all, and a five-slot thumb bar does the same work.
 */
export function PrivateShell() {
  return (
    <MoneyProvider>
      <div className="relative flex min-h-dvh flex-col [--bottom-bar:3.5rem] [--gutter:1rem] sm:[--gutter:2rem] lg:[--bottom-bar:0px]">
        <ShellAtmosphere />
        <DeskHeader />

        <main
          id="content"
          className={`relative z-10 flex flex-1 flex-col py-6 pb-24 sm:py-8 lg:pb-10 ${shellWidth}`}
        >
          <Outlet />
        </main>

        <ShellFooter className="relative z-10 hidden lg:block" />

        <ThumbBar />
      </div>
    </MoneyProvider>
  )
}

function DeskHeader() {
  const { t } = useTranslation()
  const { hidden, toggle } = useBalanceVisibility()
  const path = useRouterState({ select: (state) => state.location.pathname })

  const inside = (to: string) => path === to || path.startsWith(`${to}/`)

  return (
    <header className={`sticky top-0 z-30 hidden pt-[var(--desk-bar-top)] lg:block ${shellWidth}`}>
      <div className="border-border/70 bg-surface-sunken/75 shadow-ui-panel supports-[backdrop-filter]:bg-surface-sunken/60 flex h-[var(--desk-bar-height)] w-full items-center gap-6 rounded-2xl border px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-5">
        <Link to="/dashboard" className="shrink-0 rounded focus-visible:outline-offset-4">
          <Brand size="sm" />
        </Link>

        <nav
          className="flex h-full min-w-0 flex-1 items-center gap-6"
          aria-label={t('nav.sections')}
        >
          {deskSections.map((section) => (
            <Link
              key={section.to}
              to={section.to}
              className={cn(tab, inside(section.to) ? activeTab : undefined)}
              aria-current={inside(section.to) ? 'page' : undefined}
            >
              {t(section.key)}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <CommandPaletteHost />
          <BalanceVisibilityToggle hidden={hidden} onToggle={toggle} />
        </div>
      </div>
    </header>
  )
}

function ThumbBar() {
  const { t } = useTranslation()
  const path = useRouterState({ select: (state) => state.location.pathname })

  const active = (section: ThumbSection) =>
    section.prefix ? path === section.to || path.startsWith(`${section.to}/`) : path === section.to

  return (
    <nav
      aria-label={t('nav.sections')}
      className="border-border/70 bg-surface-sunken/85 supports-[backdrop-filter]:bg-surface-sunken/75 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 lg:hidden"
    >
      <div className="grid grid-cols-5 items-center">
        <ThumbLink {...thumbSections[0]} active={active(thumbSections[0])} />
        <ThumbLink {...thumbSections[1]} active={active(thumbSections[1])} />
        <IntakeFab />
        <ThumbLink {...thumbSections[2]} active={active(thumbSections[2])} />
        <ThumbLink {...thumbSections[3]} active={active(thumbSections[3])} />
      </div>
    </nav>
  )
}

function ThumbLink({ to, labelKey, Icon, active }: ThumbSection & { active: boolean }) {
  const { t } = useTranslation()

  return (
    <Link
      to={to}
      className={cn(
        thumbItem,
        active ? 'ui-thumb-active text-accent' : 'text-text-faint hover:text-text',
      )}
      aria-label={t(labelKey)}
      aria-current={active ? 'page' : undefined}
    >
      <Icon className="size-5" aria-hidden="true" strokeWidth={1.75} />
    </Link>
  )
}
