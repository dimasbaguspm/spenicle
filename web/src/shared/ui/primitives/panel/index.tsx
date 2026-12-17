import type { HTMLAttributes, ReactNode } from 'react'

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

type PanelProps = HTMLAttributes<HTMLElement> & {
  /** the element to render; a panel is a region, so `section` is the honest default */
  as?: 'section' | 'div' | 'article' | 'aside'
  tone?: 'raised' | 'sunken'
  /** `md` is the plate's own padding, so a screen does not repeat `p-5 sm:p-6` */
  pad?: 'none' | 'md'
  /** the vertical rhythm between the panel's children */
  gap?: PanelGap
  children: ReactNode
}

/** The one scale a panel's children are spaced on, so two plates side by side breathe alike. */
export type PanelGap = 'none' | '2' | '3' | '4' | '5'

/** Padding and rhythm, shared by `Panel` and `PanelBody`. */
export function panelSpace(pad: 'none' | 'md', gap: PanelGap): string {
  return cn(pad === 'md' && 'p-5 sm:p-6', gap !== 'none' && `space-y-${gap}`)
}

/**
 * The one plate: every card, form and list in the product sits on it. Raised is ink
 * over paper with a lit top edge; sunken is a well cut into the page. A screen never
 * writes its own border and shadow, so a re-theme is this file.
 */
export function Panel({
  as = 'section',
  tone = 'raised',
  pad = 'none',
  gap = 'none',
  className,
  children,
  ...rest
}: PanelProps) {
  const Tag = as

  return (
    <Tag
      className={cn(
        'ui-panel rounded-lg border',
        tone === 'raised'
          ? 'border-ui-panel-border bg-ui-panel-bg'
          : 'border-ui-panel-sunken-border border-dashed',
        panelSpace(pad, gap),
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}

type PanelBodyProps = {
  pad?: 'none' | 'md'
  gap?: PanelGap
  className?: string | undefined
  children: ReactNode
}

/** The padding inside a panel that also carries a head: the head rules, and this sits under it. */
export function PanelBody({ pad = 'md', gap = 'none', className, children }: PanelBodyProps) {
  return <div className={cn(panelSpace(pad, gap), className)}>{children}</div>
}

type PanelHeadProps = {
  /** the brass word that names the panel; a panel with no eyebrow starts with `title` */
  eyebrow?: string | undefined
  title?: string | undefined
  /** one control on the right, usually a button or a count */
  action?: ReactNode
}

/** The top of a panel: a brass eyebrow, a serif title, one action. No sentence: a screen says what it is for once, at the top. */
export function PanelHead({ eyebrow, title, action }: PanelHeadProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 space-y-1.5">
        {eyebrow === undefined ? null : (
          <Text as="p" tone="section">
            {eyebrow}
          </Text>
        )}
        {title === undefined ? null : (
          <Text as="h2" tone="title" className="truncate">
            {title}
          </Text>
        )}
      </div>
      {action === undefined ? null : <div className="shrink-0">{action}</div>}
    </div>
  )
}
