import { ArrowLeftRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Menu } from '@/shared/ui/primitives/menu'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import { intakes, type Mode } from './intake-chooser'

/**
 * An intake's whole screen: a plate that owns the viewport instead of a card sitting inside one. A
 * phone gets the column between the header and the thumb bar, bled to both edges; a desk keeps the
 * plate beside the chooser, because a scanner filling a 27-inch window is a mask, not a tool. The
 * difference is three classes and not a second layout.
 *
 * It wears the page's own paper. A camera's darkness used to sell the viewfinder, but the frame a
 * person aims at is the video itself, and a black plate turned the step from "snap it" to "reading
 * it" into a hole in the page.
 */
export function IntakeStage({
  children,
  className,
}: {
  children: ReactNode
  className?: string | undefined
}) {
  return (
    <div
      className={cn(
        'bg-surface-sunken text-text relative isolate overflow-hidden',
        '-mx-4 -mt-6 -mb-24 flex h-[calc(100dvh-var(--bottom-bar,0px))] flex-col sm:-mx-8 sm:-mt-8',
        'lg:mx-0 lg:mt-0 lg:mb-0 lg:h-[34rem] lg:rounded-lg',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** The row the intake commits from: a scrim under it, so a white receipt never eats the buttons. */
export function StageControls({ children }: { children: ReactNode }) {
  return (
    <div className="from-surface-sunken via-surface-sunken/85 relative z-10 mt-auto grid grid-cols-3 items-end gap-3 bg-gradient-to-t to-transparent px-5 pt-12 pb-6">
      {children}
    </div>
  )
}

const caption = 'text-text-muted text-[0.625rem] tracking-[0.14em] uppercase'

const rounds = {
  plain: 'border border-border-strong bg-surface text-text hover:bg-surface-raised',
  accent: 'border border-accent bg-accent text-on-accent',
} as const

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
  tone?: keyof typeof rounds
  size?: 'md' | 'lg'
  disabled?: boolean
}) {
  return (
    <Button
      aria-label={label}
      disabled={disabled === true}
      onClick={onClick}
      className={cn(
        'rounded-full p-0 transition duration-150 active:scale-[0.97]',
        size === 'lg' ? 'size-16' : 'size-12',
        rounds[tone],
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
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5',
        align === 'start' ? 'items-start' : align === 'center' ? 'items-center' : 'items-end',
      )}
    >
      {children}
      <Text as="span" tone="caption" className={caption}>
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
          'size-16 rounded-full border-4 bg-accent/10 p-0 hover:bg-accent/20',
          disabled === true ? 'border-border' : 'border-accent',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-11 rounded-full transition-colors',
            disabled === true ? 'bg-border' : 'bg-accent',
          )}
        />
      </Button>
    </StageCluster>
  )
}

/**
 * The way out of an intake, in the same corner of both stages. One menu rather than a cycle: the
 * other two ways in are named, so a person chooses instead of guessing what the next tap does —
 * and the menu is the only thing that opens, never a screen.
 */
export function StageSwap({ current, onPick }: { current: Mode; onPick: (mode: Mode) => void }) {
  const { t } = useTranslation()

  return (
    <Menu
      align="start"
      trigger={
        <Button
          tone="quiet"
          size="sm"
          className="border-border bg-surface text-text hover:border-border-strong hover:bg-surface-raised"
          leadingIcon={ArrowLeftRight}
        >
          {t('entry.intake.swap')}
        </Button>
      }
      items={intakes
        .filter((intake) => intake.mode !== current)
        .map((intake) => ({
          label: t(intake.key),
          onSelect: () => {
            onPick(intake.mode)
          },
        }))}
    />
  )
}
