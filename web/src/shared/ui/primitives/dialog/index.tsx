import { Dialog as ArkDialog } from '@ark-ui/react/dialog'
import { useTranslation } from 'react-i18next'
import { Portal } from '@ark-ui/react/portal'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

type DialogProps = {
  /** the element that opens the dialog; it must be a single interactive node */
  trigger: ReactNode
  title: string
  description?: string | undefined
  children: ReactNode
  footer?: ReactNode | undefined
  open?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
  /** `lg` is a two-column editor; `full` is a viewer: the panel takes the width and the media the height */
  size?: 'md' | 'lg' | 'full' | undefined
  /** `palette` is the top-anchored jump list: no chrome, its own footer and palette ornament */
  variant?: 'dialog' | 'palette' | undefined
  /** Some prompts provide their own footer actions and hide the default Close button. */
  showClose?: boolean | undefined
}

/**
 * Ark owns the focus trap, the scroll lock, the escape/outside dismissal and the aria
 * labelling; we own the dimmed backdrop, the panel and the button row.
 *
 * The backdrop and the panel are portalled to the body, not left where the trigger sits. A dialog
 * trigger lives in a row that is often blurred (`backdrop-blur` on the action bar) or sticky, and
 * either one makes that row the containing block for a `position: fixed` descendant: the panel
 * would then be centred in the bar at the bottom of the screen instead of in the window.
 */
export function Dialog({
  trigger,
  title,
  description,
  children,
  footer,
  open,
  onOpenChange,
  size = 'md',
  variant = 'dialog',
  showClose = true,
}: DialogProps) {
  const { t } = useTranslation()

  if (variant === 'palette') {
    return (
      <ArkDialog.Root
        open={open}
        onOpenChange={(details) => {
          onOpenChange?.(details.open)
        }}
      >
        <ArkDialog.Trigger asChild>{trigger}</ArkDialog.Trigger>
        <Portal>
          <ArkDialog.Backdrop className="ui-backdrop bg-ui-dialog-backdrop fixed inset-0 z-40" />
          <ArkDialog.Positioner className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[8vh] pb-4 sm:pt-[12vh]">
            <ArkDialog.Content className="ui-dialog-panel ui-command-panel border-ui-dialog-border bg-ui-dialog-surface shadow-ui-dialog flex max-h-[min(72dvh,36rem)] w-full max-w-xl flex-col overflow-hidden rounded-xl border">
              <div className="sr-only">
                <ArkDialog.Title>{title}</ArkDialog.Title>
                {description === undefined ? null : (
                  <ArkDialog.Description>{description}</ArkDialog.Description>
                )}
              </div>
              {children}
            </ArkDialog.Content>
          </ArkDialog.Positioner>
        </Portal>
      </ArkDialog.Root>
    )
  }

  return (
    <ArkDialog.Root
      open={open}
      onOpenChange={(details) => {
        onOpenChange?.(details.open)
      }}
    >
      <ArkDialog.Trigger asChild>{trigger}</ArkDialog.Trigger>
      <Portal>
        <ArkDialog.Backdrop className="ui-backdrop bg-ui-dialog-backdrop fixed inset-0 z-40" />
        <ArkDialog.Positioner className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <ArkDialog.Content
            className={
              size === 'full'
                ? 'ui-dialog-panel border-ui-dialog-border bg-ui-dialog-surface flex max-h-[92vh] w-full max-w-6xl flex-col gap-3 overflow-auto rounded-lg border p-3 shadow-ui-dialog'
                : size === 'lg'
                  ? 'ui-dialog-panel border-ui-dialog-border bg-ui-dialog-surface flex max-h-[92vh] w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-lg border p-4 shadow-ui-dialog'
                  : 'ui-dialog-panel border-ui-dialog-border bg-ui-dialog-surface flex max-h-[92vh] w-full max-w-md flex-col gap-4 rounded-lg border p-5 shadow-ui-dialog'
            }
          >
            <ArkDialog.Title asChild>
              <Text as="h2" tone="title">
                {title}
              </Text>
            </ArkDialog.Title>
            {description === undefined ? null : (
              <ArkDialog.Description asChild>
                <Text as="p" tone="muted">
                  {description}
                </Text>
              </ArkDialog.Description>
            )}
            <div
              className={cn(
                'text-text text-sm',
                size !== 'full' && 'min-h-0 flex-1 overflow-y-auto pr-1',
              )}
            >
              {children}
            </div>
            <div className="flex items-center justify-end gap-2">
              {footer}
              {showClose ? (
                <ArkDialog.CloseTrigger asChild>
                  <Button tone="quiet" size="sm">
                    <X className="size-4" aria-hidden="true" strokeWidth={1.75} />
                    {t('common.close')}
                  </Button>
                </ArkDialog.CloseTrigger>
              ) : null}
            </div>
          </ArkDialog.Content>
        </ArkDialog.Positioner>
      </Portal>
    </ArkDialog.Root>
  )
}
