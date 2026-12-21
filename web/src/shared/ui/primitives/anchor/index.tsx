import { Link, type LinkComponentProps } from '@tanstack/react-router'

import { cn } from '@/shared/lib/cn'
import { shortRef } from '@/shared/lib/ref'

/** Every inline text pointer to another entity wears the same visible anchor treatment. */
export const anchorClass =
  'rounded-sm decoration-accent/60 underline underline-offset-4 transition-colors hover:text-accent hover:decoration-accent'

type RefRoute =
  | '/ledger/$ref'
  | '/manage/accounts/$ref'
  | '/manage/categories/$ref'
  | '/manage/payees/$ref'
  | '/manage/recurring/$ref'
  | '/manage/rules/$ref'
  | '/manage/budgets/$ref'
  | '/manage/captures/$ref'
  | '/manage/imports/$ref'
  | '/manage/exports/$ref'
  | '/manage/mail/messages/$ref'
  | '/manage/access/token/$ref'
  | '/manage/access/session/$ref'

export function Anchor({ className, ...props }: LinkComponentProps<'a'>) {
  return <Link {...props} className={cn(anchorClass, className)} />
}

export function RefAnchor({
  to,
  value,
  className,
}: {
  to: RefRoute
  value: string
  className?: string | undefined
}) {
  return (
    <Link
      to={to}
      params={{ ref: value }}
      title={value}
      className={cn(anchorClass, 'font-mono text-[0.6875rem] tracking-tight', className)}
    >
      {shortRef(value)}
    </Link>
  )
}
