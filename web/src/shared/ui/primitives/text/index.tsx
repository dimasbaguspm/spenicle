import type { ElementType, HTMLAttributes, ReactNode } from 'react'

import { cn } from '@/shared/lib/cn'

type TextAs =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'p'
  | 'span'
  | 'label'
  | 'pre'
  | 'code'
  | 'strong'
  | 'em'
  | 'small'

type TextProps = HTMLAttributes<HTMLElement> & {
  /** the element to render; the look comes from `tone`, never from the tag alone */
  as?: TextAs
  tone?: 'display' | 'title' | 'section' | 'body' | 'muted' | 'caption' | 'code' | 'figure'
  /** a casing the word carries, whatever the tone: `02 NOV 26`, `PAID` */
  decoration?: 'uppercase'
  children: ReactNode
}

const tones: Record<NonNullable<TextProps['tone']>, string> = {
  // the one serif: a wordmark, a screen title, an empty state — nothing else
  display:
    'font-display text-text text-[2.125rem] leading-[1.02] font-semibold tracking-[-0.025em] sm:text-[2.625rem]',
  title: 'font-display text-text text-xl leading-tight font-semibold',
  // a quiet eyebrow above a panel: mono, wide-tracked, never a heading by itself
  section: 'text-text-muted font-mono text-[0.625rem] leading-none tracking-[0.18em] uppercase',
  body: 'text-text text-sm',
  muted: 'text-text-muted text-sm',
  caption: 'text-text-muted text-xs leading-relaxed',
  code: 'text-text-muted font-mono text-[0.8125rem] tracking-tight',
  // every money amount and every date: one width per digit, in a column
  figure: 'text-text font-mono text-sm tabular-nums tracking-tight',
}

const decorations: Record<NonNullable<TextProps['decoration']>, string> = {
  uppercase: 'uppercase',
}

/**
 * The one text primitive: a tag decides the semantics, `tone` decides the look and
 * `decoration` adds the one casing a word carries on top of it. A screen can write
 * `as="label"` and let Ark's field clone `htmlFor` onto it, and the type scale stays in
 * this file instead of in twenty `className` strings.
 */
export function Text({
  as = 'p',
  tone = 'body',
  decoration,
  className,
  children,
  ...rest
}: TextProps) {
  const Tag = as as ElementType

  return (
    <Tag
      className={cn(
        tones[tone],
        decoration === undefined ? undefined : decorations[decoration],
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
