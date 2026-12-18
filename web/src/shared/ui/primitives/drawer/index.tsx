import { Drawer as ArkDrawer } from '@ark-ui/react/drawer'
import { Portal } from '@ark-ui/react/portal'
import { X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/cn'

import { Button } from '@/shared/ui/primitives/button'
import { SheetLayer } from '@/shared/ui/primitives/sheet-layer'

type DrawerProps = {
  label: string
  /** where it enters from: the nav is a left rail, a filter is a sheet from the bottom */
  side?: 'left' | 'bottom'
  /** the element that opens it; it must be a single interactive node */
  trigger: ReactNode
  /**
   * A click on the content closes it, which is what a nav wants. A sheet holding a form says no,
   * so a control inside it does not dismiss the work.
   */
  closeOnContentClick?: boolean
  /** fired as it opens, for a sheet that starts from a fresh copy of the current value */
  onOpen?: (() => void) | undefined
  open?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
  /** a function child receives `close`, for a form whose Apply button ends in a dismissal */
  children: ReactNode | ((close: () => void) => ReactNode)
}

/**
 * Ark owns focus trapping, the scroll lock, escape and the backdrop contract; we own the paper.
 * A left rail is the nav; a bottom sheet is a filter, or a list to pick one row from — and a sheet
 * that holds controls publishes its depth, so a picker inside it stays an anchored list instead of
 * stacking a second sheet.
 *
 * The backdrop and the sheet are portalled to the body, not left where the trigger sits. A trigger
 * lives in a row that is often blurred (`backdrop-blur` on the action bar) or sticky, and either
 * one makes that row the containing block for a `position: fixed` descendant: the sheet would then
 * be sized and placed by the row instead of by the window.
 */
export function Drawer({
  label,
  side = 'left',
  trigger,
  closeOnContentClick = true,
  onOpen,
  open,
  onOpenChange,
  children,
}: DrawerProps) {
  const { t } = useTranslation()
  const [internalOpen, setInternalOpen] = useState(false)
  const shown = open ?? internalOpen
  const update = (next: boolean) => {
    if (open === undefined) {
      setInternalOpen(next)
    }

    onOpenChange?.(next)
  }
  const close = () => {
    update(false)
  }
  const content = typeof children === 'function' ? children(close) : children

  return (
    <ArkDrawer.Root
      open={shown}
      onOpenChange={(details) => {
        if (details.open) {
          onOpen?.()
        }

        update(details.open)
      }}
    >
      <ArkDrawer.Trigger asChild>{trigger}</ArkDrawer.Trigger>
      <Portal>
        <ArkDrawer.Backdrop className="ui-backdrop bg-ui-drawer-backdrop fixed inset-0 z-40" />
        <ArkDrawer.Positioner
          className={`fixed inset-0 z-50 flex ${side === 'bottom' ? 'items-end' : 'items-stretch'}`}
        >
          <ArkDrawer.Content
            className={
              side === 'bottom'
                ? 'bg-ui-drawer-surface border-ui-drawer-border sheet-in flex max-h-[92dvh] w-full flex-col gap-3 overflow-hidden rounded-t-xl border-t px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-ui-drawer-sheet'
                : 'ui-drawer-rail-panel bg-ui-drawer-surface border-ui-drawer-border overscroll-contain flex h-full w-[min(20rem,85vw)] flex-col gap-6 border-r p-5 shadow-ui-drawer-rail'
            }
          >
            <div className="flex items-center justify-between">
              <ArkDrawer.Title asChild>
                <span className="font-display text-text text-xl font-semibold">{label}</span>
              </ArkDrawer.Title>
              <ArkDrawer.CloseTrigger asChild>
                <Button tone="ghost" size="sm" aria-label={t('common.close')}>
                  <X className="size-4" aria-hidden="true" strokeWidth={1.75} />
                </Button>
              </ArkDrawer.CloseTrigger>
            </div>
            <div
              className={cn(
                'flex flex-col gap-3 text-sm',
                side === 'bottom' && 'min-h-0 flex-1 overflow-y-auto',
              )}
              onClick={
                closeOnContentClick
                  ? () => {
                      close()
                    }
                  : undefined
              }
              role="presentation"
            >
              {side === 'bottom' ? <SheetLayer>{content}</SheetLayer> : content}
            </div>
          </ArkDrawer.Content>
        </ArkDrawer.Positioner>
      </Portal>
    </ArkDrawer.Root>
  )
}
