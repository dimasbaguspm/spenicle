import { Popover as ArkPopover } from '@ark-ui/react/popover'
import type { ReactNode } from 'react'

import { Text } from '@/components/primitives/text'

type PopoverProps = {
  trigger: ReactNode
  title?: string | undefined
  open?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
  children: ReactNode
}

/** Ark owns focus management and the escape contract; we own the card. */
export function Popover({ trigger, title, open, onOpenChange, children }: PopoverProps) {
  return (
    <ArkPopover.Root open={open} onOpenChange={(details) => onOpenChange?.(details.open)}>
      <ArkPopover.Trigger asChild>{trigger}</ArkPopover.Trigger>
      <ArkPopover.Positioner>
        <ArkPopover.Content className="border-border bg-surface-raised z-50 w-64 rounded-md border p-3 shadow-md">
          {title === undefined ? null : (
            <ArkPopover.Title asChild>
              <Text as="p" tone="section" className="mb-1.5">
                {title}
              </Text>
            </ArkPopover.Title>
          )}
          <div className="text-sm">{children}</div>
        </ArkPopover.Content>
      </ArkPopover.Positioner>
    </ArkPopover.Root>
  )
}
