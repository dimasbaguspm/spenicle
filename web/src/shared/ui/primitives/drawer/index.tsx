import { Drawer as ArkDrawer } from '@ark-ui/react/drawer'
import { Portal } from '@ark-ui/react/portal'
import { X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/primitives/button'
import { SheetLayer } from '@/shared/ui/primitives/sheet-layer'
import { Text } from '@/shared/ui/primitives/text'

export const drawerPanelId = 'spenicle-drawer-panel'

type DrawerProps = {
  label: string
  description?: string | undefined
  /** where it enters from: the nav is a left rail, a filter is a right drawer on a desk and a sheet on a phone */
  side?: 'left' | 'bottom' | 'right'
  /** the element that opens it; it must be a single interactive node */
  trigger?: ReactNode | undefined
  /** fired as it opens, for a sheet that starts from a fresh copy of the current value */
  onOpen?: (() => void) | undefined
  open?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
  footer?: ReactNode | undefined
  initialFocusEl?: (() => HTMLElement | null) | undefined
  finalFocusEl?: (() => HTMLElement | null) | undefined
  /** a function child receives `close`, for a form whose Apply button ends in a dismissal */
  children: ReactNode | ((close: () => void) => ReactNode)
}

/**
 * Ark owns focus trapping, the scroll lock, escape and the backdrop contract; we own the paper.
 * A left rail is the nav; a bottom sheet is a filter on a phone and a right drawer on a desk, and
 * the two keep the same header, scrolling body and pinned footer so a filter never moves its
 * action row off screen. A sheet that holds controls publishes its depth, so a picker inside it
 * stays an anchored list instead of stacking a second sheet.
 *
 * The backdrop and the panel are portalled to the body, not left where the trigger sits. A trigger
 * lives in a row that is often blurred (`backdrop-blur` on the action bar) or sticky, and either
 * one makes that row the containing block for a `position: fixed` descendant: the sheet would then
 * be sized and placed by the row instead of by the window.
 */
export function Drawer({
  label,
  description,
  side = 'left',
  trigger,
  onOpen,
  open,
  onOpenChange,
  footer,
  initialFocusEl,
  finalFocusEl,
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
      ids={{ content: drawerPanelId }}
      onOpenChange={(details) => {
        if (details.open) {
          onOpen?.()
        }

        update(details.open)
      }}
      {...(initialFocusEl === undefined ? {} : { initialFocusEl })}
      {...(finalFocusEl === undefined ? {} : { finalFocusEl })}
    >
      {trigger === undefined ? null : <ArkDrawer.Trigger asChild>{trigger}</ArkDrawer.Trigger>}
      <Portal>
        <ArkDrawer.Backdrop className="ui-drawer-backdrop bg-ui-drawer-backdrop fixed inset-0 z-40 lg:backdrop-blur-sm" />
        <ArkDrawer.Positioner
          className={cn(
            'fixed inset-0 z-50 flex',
            side === 'bottom' && 'items-end',
            side === 'left' && 'items-stretch',
            side === 'right' && 'items-stretch justify-end',
          )}
        >
          <ArkDrawer.Content
            id={drawerPanelId}
            className={cn(
              'ui-drawer-panel bg-ui-drawer-surface text-text flex flex-col overflow-hidden',
              side === 'bottom' &&
                'ui-drawer-panel-bottom border-ui-drawer-border max-h-[92dvh] w-full rounded-t-xl border-t shadow-ui-drawer-sheet',
              side === 'right' &&
                'ui-drawer-panel-right border-ui-drawer-border h-dvh w-[min(28rem,92vw)] border-l',
              side === 'left' &&
                'ui-drawer-rail-panel border-ui-drawer-border h-full w-[min(20rem,85vw)] border-r shadow-ui-drawer-rail',
            )}
          >
            <div className="border-border/70 flex shrink-0 items-start justify-between gap-3 border-b px-4 pt-4 pb-3 sm:px-5 lg:pt-5">
              <div className="min-w-0 flex-1">
                <ArkDrawer.Title asChild>
                  <span className="font-display text-text block text-lg font-semibold sm:text-xl">
                    {label}
                  </span>
                </ArkDrawer.Title>
                {description === undefined ? null : (
                  <ArkDrawer.Description asChild>
                    <Text as="p" tone="muted" className="mt-1 text-sm">
                      {description}
                    </Text>
                  </ArkDrawer.Description>
                )}
              </div>
              <ArkDrawer.CloseTrigger asChild>
                <Button
                  tone="ghost"
                  size="sm"
                  aria-label={t('common.close')}
                  className="size-11 shrink-0 px-0 lg:size-9"
                >
                  <X className="size-4" aria-hidden="true" strokeWidth={1.75} />
                </Button>
              </ArkDrawer.CloseTrigger>
            </div>

            <div
              className={cn(
                'text-text min-h-0 flex-1 overflow-y-auto overscroll-contain text-sm',
                side === 'left' ? 'space-y-6 p-5' : 'px-4 pb-4 sm:px-5',
                side === 'right' && 'pb-5',
              )}
            >
              {side === 'bottom' ? <SheetLayer>{content}</SheetLayer> : content}
            </div>

            {footer === undefined ? null : (
              <div
                className={cn(
                  'border-border flex shrink-0 items-center gap-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5',
                  side === 'right' && 'pb-5',
                )}
              >
                {footer}
              </div>
            )}
          </ArkDrawer.Content>
        </ArkDrawer.Positioner>
      </Portal>
    </ArkDrawer.Root>
  )
}
