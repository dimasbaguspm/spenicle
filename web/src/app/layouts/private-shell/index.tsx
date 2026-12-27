import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import { BookOpen, ChartLine, Home, Layers, Search, Sparkles } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Brand } from '@/app/layouts/brand'
import { ShellAtmosphere } from '@/app/layouts/atmosphere'
import { ShellFooter } from '@/app/layouts/footer'
import { IntakeFab } from '@/app/layouts/private-shell/intake-fab'
import { CommandPaletteHost } from '@/app/providers'
import { MoneyProvider } from '@/app/providers/money-provider'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { cn } from '@/shared/lib/cn'
import { openPalette } from '@/shared/lib/palette'
import { useMeta } from '@/shared/hooks/use-meta'
import { rememberOwnerName } from '@/shared/lib/owner-name'
import { layoutWidth } from '@/app/layouts/width'

/** The four screens the desk nav carries; everything else is one click from Manage. */
const deskSections = [
  { to: '/dashboard', key: 'nav.home' },
  { to: '/ledger', key: 'nav.register' },
  { to: '/assistant', key: 'nav.assistant' },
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
 * below `lg` a slim top row carries the brand and search, and a five-slot thumb bar does the rest.
 */
export function PrivateShell() {
  const meta = useMeta()
  const ownerName = meta.data?.settings.name

  useEffect(() => {
    if (ownerName !== undefined) {
      rememberOwnerName(ownerName)
    }
  }, [ownerName])

  return (
    <MoneyProvider>
      <div className="relative flex min-h-dvh flex-col [--bottom-bar:3.5rem] [--gutter:1rem] sm:[--gutter:2rem] lg:[--bottom-bar:0px]">
        <ShellAtmosphere />
        <MobileTopBar />
        <DeskHeader />

        <main
          id="content"
          className={`relative z-10 flex flex-1 flex-col py-6 pb-24 sm:py-8 lg:pb-10 ${layoutWidth}`}
        >
          <ScreenOutlet />
        </main>

        <ShellFooter className="relative z-10 hidden lg:block" />

        <ThumbBar />
      </div>
    </MoneyProvider>
  )
}

/** The phone's only fixed entry to search; the plus still carries its own copy inside the menu. */
function MobileTopBar() {
  const { t } = useTranslation()

  return (
    <div
      className={cn(
        'relative z-10 flex items-center justify-between gap-3 pt-4 lg:hidden',
        layoutWidth,
      )}
    >
      <Link
        to="/dashboard"
        className="flex shrink-0 items-center rounded focus-visible:outline-offset-4"
      >
        <Brand size="sm" />
      </Link>
      <div className="flex items-center gap-1.5">
        <Link to="/assistant" className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
          <Sparkles className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          {t('nav.assistant')}
        </Link>
        <Button
          tone="quiet"
          size="sm"
          leadingIcon={Search}
          onClick={() => {
            openPalette()
          }}
        >
          {t('common.search')}
        </Button>
      </div>
    </div>
  )
}

/**
 * The route outlet and the content-only arrival animation. Reading the path here keeps the shell
 * and the atmosphere still: only the screen column moves when a new place opens.
 */
function ScreenOutlet() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const root = useRef<HTMLDivElement>(null)
  const shown = useRef(pathname)

  useEffect(() => {
    if (shown.current === pathname) {
      return
    }

    shown.current = pathname
    const node = root.current

    if (
      node === null ||
      typeof node.animate !== 'function' ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return
    }

    const styles = getComputedStyle(document.documentElement)
    const parsed = Number.parseFloat(styles.getPropertyValue('--app-motion-base'))
    const duration = Number.isFinite(parsed) && parsed > 0 ? parsed : 220
    const easing = styles.getPropertyValue('--app-ease-spring').trim() || 'ease-out'

    node.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration, easing },
    )
  }, [pathname])

  return (
    <div ref={root} className="flex flex-1 flex-col">
      <Outlet />
    </div>
  )
}

function DeskHeader() {
  const { t } = useTranslation()
  const path = useRouterState({ select: (state) => state.location.pathname })

  const inside = (to: string) => path === to || path.startsWith(`${to}/`)

  return (
    <header className={`sticky top-0 z-30 hidden pt-[var(--desk-bar-top)] lg:block ${layoutWidth}`}>
      <div className="border-border/70 bg-surface-sunken/95 shadow-ui-panel flex h-[var(--desk-bar-height)] w-full items-center gap-6 rounded-2xl border px-4 sm:px-5">
        <Link
          to="/dashboard"
          className="flex shrink-0 items-center rounded focus-visible:outline-offset-4"
        >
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
        </div>
      </div>
    </header>
  )
}

function ThumbBar() {
  const { t } = useTranslation()
  const path = useRouterState({ select: (state) => state.location.pathname })
  const intake = path === '/ledger/new' || path.startsWith('/ledger/new/')

  const active = (section: ThumbSection) =>
    section.prefix ? path === section.to || path.startsWith(`${section.to}/`) : path === section.to

  return (
    <nav
      aria-label={t('nav.sections')}
      className={cn(
        'border-border/70 bg-surface-sunken/95 fixed inset-x-0 bottom-0 border-t pb-[env(safe-area-inset-bottom)] lg:hidden',
        intake ? 'z-[60]' : 'z-30',
      )}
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
