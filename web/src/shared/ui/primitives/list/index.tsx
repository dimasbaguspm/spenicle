import type { LiHTMLAttributes, OlHTMLAttributes, ReactNode } from 'react'

import { cn } from '@/shared/lib/cn'

type ListProps = OlHTMLAttributes<HTMLOListElement> & {
  /** an ordered list is a sequence a person counts: steps, a ranking, a plan */
  as?: 'ul' | 'ol'
  /** `divided` rules between rows, `spaced` breathes instead, `plain` draws nothing */
  variant?: 'plain' | 'divided' | 'spaced'
  children: ReactNode
}

/**
 * Every list in the product: a register, a picker, a set of steps. The element keeps the
 * semantics and the variant owns the ruling, so a screen never writes `divide-y` or
 * `border-t first:border-t-0` on a row again.
 */
export function List({ as = 'ul', variant = 'plain', className, children, ...rest }: ListProps) {
  const Tag = as

  return (
    <Tag
      className={cn(
        variant === 'divided' && 'divide-border divide-y',
        variant === 'spaced' && 'space-y-3',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** One row of a `List`: the element a screen keeps, with the row's own layout on top. */
export function ListItem({ className, children, ...rest }: LiHTMLAttributes<HTMLLIElement>) {
  return (
    <li className={cn(className)} {...rest}>
      {children}
    </li>
  )
}
