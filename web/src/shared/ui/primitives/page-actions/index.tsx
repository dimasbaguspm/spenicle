import { Link, useNavigate } from '@tanstack/react-router'
import { Ellipsis, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { Menu } from '@/shared/ui/primitives/menu'
import { cn } from '@/shared/lib/cn'

export type PageAction = {
  key: string
  label: string
  icon: LucideIcon
  /** a link action navigates; a plain action fires. A page passes one or the other. */
  to?: string | undefined
  params?: Record<string, string> | undefined
  onSelect?: (() => void) | undefined
  pending?: boolean | undefined
}

/**
 * The actions of a screen, in one shape across the app: one verb inline, a second inline from `sm`
 * up, and the rest behind an ellipsis. A phone never has to fit three buttons in a header, and the
 * inline ones always wear the same variant so a row of actions reads as one control, not three
 * different weights.
 */
export function PageActions({ actions }: { actions: readonly PageAction[] }) {
  const navigate = useNavigate()

  if (actions.length === 0) {
    return null
  }

  const inline = actions.slice(0, 2)
  const overflow = actions.slice(2)

  // a screen hands in the route it already knows; a component cannot name every route it might take
  const fire = (action: PageAction) => {
    if (action.to !== undefined) {
      void navigate({ to: action.to, params: action.params } as never)

      return
    }

    action.onSelect?.()
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {inline.map((action, index) => (
        <Link
          key={action.key}
          to={(action.to ?? '.') as never}
          params={action.params as never}
          onClick={
            action.onSelect === undefined
              ? undefined
              : () => {
                  action.onSelect?.()
                }
          }
          className={cn(
            buttonStyles({ tone: 'ghost', size: 'sm' }),
            index === 1 ? 'hidden sm:inline-flex' : undefined,
            action.pending === true ? 'pointer-events-none opacity-60' : undefined,
          )}
        >
          <action.icon className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          {action.label}
        </Link>
      ))}

      {overflow.length === 0 ? null : (
        <>
          <span className="sm:hidden">
            <Overflow actions={actions.slice(1)} fire={fire} />
          </span>
          <span className="hidden sm:inline-flex">
            <Overflow actions={overflow} fire={fire} />
          </span>
        </>
      )}
    </div>
  )
}

function Overflow({
  actions,
  fire,
}: {
  actions: readonly PageAction[]
  fire: (action: PageAction) => void
}) {
  const { t } = useTranslation()

  return (
    <Menu
      trigger={
        <button
          type="button"
          aria-label={t('common.moreActions')}
          className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }), 'px-2')}
        >
          <Ellipsis className="size-4" aria-hidden="true" strokeWidth={1.75} />
        </button>
      }
      items={actions.map((action) => ({
        label: action.label,
        onSelect: () => {
          fire(action)
        },
      }))}
    />
  )
}
