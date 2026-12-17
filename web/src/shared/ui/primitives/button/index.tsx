import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle, type LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { Icon } from '@/shared/ui/primitives/icon'
import { cn } from '@/shared/lib/cn'

/**
 * A button is a lacquered plate: a solid fill, a lit top edge and a shadow that
 * makes it sit above the paper. Pressing it moves it down by a pixel, not by a
 * scale, because a ledger should not wobble.
 */
export const buttonStyles = cva(
  [
    'relative inline-flex items-center justify-center gap-2 rounded-md font-medium',
    'select-none whitespace-nowrap',
    'transition-colors duration-150',
    'focus-visible:ring-2 focus-visible:ring-ui-focus-ring/70 focus-visible:ring-offset-2',
    'focus-visible:ring-offset-ui-focus-ring-offset focus-visible:outline-none',
    // a disabled button is not a faded button: it loses its lacquer entirely
    'disabled:pointer-events-none disabled:border-ui-button-disabled-border disabled:bg-ui-button-disabled-bg disabled:text-ui-button-disabled-fg',
  ].join(' '),
  {
    variants: {
      tone: {
        primary:
          'text-ui-button-fg border border-ui-button-border bg-ui-button-bg hover:bg-ui-button-bg-hover',
        quiet:
          'text-ui-button-quiet-fg border border-ui-button-quiet-border bg-ui-button-quiet-bg hover:border-ui-button-quiet-border-hover hover:bg-ui-button-quiet-bg-hover',
        ghost:
          'text-ui-button-ghost-fg hover:bg-ui-button-ghost-bg-hover hover:text-ui-button-ghost-fg-hover border border-transparent',
        danger: [
          'text-ui-button-danger-fg hover:text-ui-button-danger-fg-hover',
          'bg-ui-button-danger-bg hover:bg-ui-button-danger-bg-hover',
          'border border-ui-button-danger-border hover:border-ui-button-danger-border-hover',
        ].join(' '),
      },
      size: {
        sm: 'h-9 px-3 text-[0.8125rem]',
        md: 'h-10 px-4 text-sm',
        lg: 'h-11 px-5 text-sm',
      },
      block: {
        true: 'w-full',
        false: '',
      },
    },
    defaultVariants: { tone: 'primary', size: 'md', block: false },
  },
)

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> &
  VariantProps<typeof buttonStyles> & {
    children: ReactNode
    className?: string | undefined
    leadingIcon?: LucideIcon | undefined
    trailingIcon?: LucideIcon | undefined
    loading?: boolean | undefined
  }

/**
 * Ark has no Button, so this one is ours: it keeps the label and swaps in a spinner, because a
 * button that blanks while it works loses the one word the screen was about.
 */
export function Button({
  tone,
  size,
  block,
  className,
  type = 'button',
  children,
  leadingIcon,
  trailingIcon,
  loading = false,
  disabled,
  ...rest
}: ButtonProps) {
  const iconSize = size === 'sm' ? 'xs' : 'sm'

  return (
    <button
      type={type}
      className={cn(buttonStyles({ tone, size, block }), className)}
      disabled={disabled === true || loading}
      aria-busy={loading ? true : undefined}
      {...rest}
    >
      {loading ? (
        <Icon as={LoaderCircle} size={iconSize} className="animate-spin" aria-hidden="true" />
      ) : leadingIcon === undefined ? null : (
        <Icon as={leadingIcon} size={iconSize} aria-hidden="true" />
      )}
      {children}
      {trailingIcon === undefined ? null : (
        <Icon as={trailingIcon} size={iconSize} aria-hidden="true" />
      )}
    </button>
  )
}
