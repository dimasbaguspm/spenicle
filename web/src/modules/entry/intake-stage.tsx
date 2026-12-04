import { ArrowLeftRight, type LucideIcon } from 'lucide-react'
import { createContext, useContext, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'

/**
 * What an intake's plate is made of. A camera is a dark plate because a viewfinder is: the frame has
 * to be the brightest thing on the screen. A microphone has no such need, and a black rectangle under
 * a sentence reads as a hole in the page, so the voice path wears the page's own paper instead.
 */
type StageTone = 'ink' | 'surface'

const StageToneContext = createContext<StageTone>('ink')

/**
 * An intake's whole screen: a plate that owns the viewport instead of a card sitting inside one. A
 * phone gets the column between the header and the thumb bar, bled to both edges; a desk keeps the
 * plate beside the chooser, because a scanner filling a 27-inch window is a mask, not a tool. The
 * difference is three classes and not a second layout.
 */
export function IntakeStage({
  children,
  className,
  tone = 'ink',
}: {
  children: ReactNode
  className?: string | undefined
  tone?: StageTone
}) {
  return (
    <StageToneContext.Provider value={tone}>
      <div
        className={cn(
          'relative isolate overflow-hidden',
          tone === 'ink' ? 'bg-ink-950 text-porcelain-100' : 'bg-surface-sunken text-text',
          '-mx-4 -mt-6 -mb-24 flex h-[calc(100dvh-var(--bottom-bar,0px))] flex-col sm:-mx-8 sm:-mt-8',
          'lg:mx-0 lg:mt-0 lg:mb-0 lg:h-[34rem] lg:rounded-lg',
          className,
        )}
      >
        {children}
      </div>
    </StageToneContext.Provider>
  )
}

const scrim: Record<StageTone, string> = {
  ink: 'from-ink-950 via-ink-950/85',
  surface: 'from-surface-sunken via-surface-sunken/85',
}

/** The row the intake commits from: a scrim under it, so a white receipt never eats the buttons. */
export function StageControls({ children }: { children: ReactNode }) {
  const tone = useContext(StageToneContext)

  return (
    <div
      className={cn(
        scrim[tone],
        'relative z-10 mt-auto grid grid-cols-3 items-end gap-3 bg-gradient-to-t to-transparent px-5 pt-12 pb-6',
      )}
    >
      {children}
    </div>
  )
}

const names: Record<StageTone, string> = {
  ink: 'text-white/60',
  surface: 'text-text-muted',
}

const caption = 'text-[0.625rem] tracking-[0.14em] uppercase'

const actions: Record<StageTone, Record<'plain' | 'accent', string>> = {
  ink: {
    plain: 'border border-white/25 bg-white/10 text-white/90 hover:bg-white/20',
    accent: 'bg-porcelain-50 text-ink-950 border-porcelain-100 hover:bg-white',
  },
  surface: {
    plain: 'border border-border-strong bg-surface text-text hover:bg-surface-raised',
    accent: 'border border-accent bg-accent text-on-accent',
  },
}

/** A round action on the stage, with no name of its own: the cluster says what it is. */
export function StageRound({
  label,
  Icon,
  onClick,
  tone = 'plain',
  size = 'md',
  disabled,
}: {
  label: string
  Icon: LucideIcon
  onClick?: (() => void) | undefined
  tone?: 'plain' | 'accent'
  size?: 'md' | 'lg'
  disabled?: boolean
}) {
  const stage = useContext(StageToneContext)

  return (
    <Button
      aria-label={label}
      disabled={disabled === true}
      onClick={onClick}
      className={cn(
        'rounded-full p-0 transition duration-150 active:scale-[0.97]',
        size === 'lg' ? 'size-16' : 'size-12',
        actions[stage][tone],
      )}
    >
      <Icon
        className={cn(size === 'lg' ? 'size-6' : 'size-5', 'icon-in')}
        aria-hidden="true"
        strokeWidth={1.75}
      />
    </Button>
  )
}

/**
 * One control and its name: a thumb knows the icon, but a screen that only ever shows icons is a
 * puzzle for everyone who has not been told the answer. The child may be a `Button` or something
 * that renders one — the file trigger is the same shape, and it is a button too.
 */
export function StageCluster({
  caption: name,
  align = 'end',
  children,
}: {
  caption: string
  align?: 'start' | 'center' | 'end'
  children: ReactNode
}) {
  const tone = useContext(StageToneContext)

  return (
    <div
      className={cn(
        'flex flex-col gap-1.5',
        align === 'start' ? 'items-start' : align === 'center' ? 'items-center' : 'items-end',
      )}
    >
      {children}
      <Text as="span" tone="caption" className={cn(caption, names[tone])}>
        {name}
      </Text>
    </div>
  )
}

/** The shutter: one round target in the middle, the way every camera in a pocket has one. */
export function StageShutter({
  label,
  caption: name,
  onClick,
  disabled,
}: {
  label: string
  caption: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <StageCluster caption={name} align="center">
      <Button
        aria-label={label}
        disabled={disabled === true}
        onClick={onClick}
        className={cn(
          'size-16 rounded-full border-4 bg-white/10 p-0 hover:bg-white/20',
          disabled === true ? 'border-white/25' : 'border-white/85',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-11 rounded-full transition-colors',
            disabled === true ? 'bg-white/20' : 'bg-white/90',
          )}
        />
      </Button>
    </StageCluster>
  )
}

const ways: Record<StageTone, string> = {
  ink: 'border-white/25 bg-ink-950/70 hover:bg-ink-900 text-white/90 hover:text-white',
  surface: 'border-border bg-surface hover:bg-surface-raised text-text',
}

/** The way out of an intake: back to the other two, never out of the ledger. */
export function StageSwap({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  const tone = useContext(StageToneContext)

  return (
    <Button
      tone="quiet"
      size="sm"
      className={ways[tone]}
      leadingIcon={ArrowLeftRight}
      onClick={onClick}
    >
      {t('entry.intake.swap')}
    </Button>
  )
}
