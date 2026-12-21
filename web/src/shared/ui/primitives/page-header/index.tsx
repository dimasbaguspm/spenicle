import { useRouterState } from '@tanstack/react-router'
import { CircleHelp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { tourPointKeys, type TourId } from '@/shared/lib/tour'

import { Breadcrumb } from '@/shared/ui/primitives/breadcrumb'
import { Button } from '@/shared/ui/primitives/button'
import { Popover } from '@/shared/ui/primitives/popover'
import { Text } from '@/shared/ui/primitives/text'

type Crumb = {
  label: string
  to?: string | undefined
}

type Tour = {
  id: TourId
}

/**
 * The top of every signed-in screen: the trail back to the dashboard, a name for the screen, one
 * sentence under it, and one action.
 *
 * A phone shows the title too, one size down: the crumb alone told a reader where they were but not
 * what they were looking at, and a 24px line costs less than a wrong screen.
 *
 * A screen that carries a `tour` shows a question mark beside its title, and the answer is one click
 * away. It never opens on its own: a popover that appears under the cursor before a page has
 * settled is an interruption, not an explanation.
 */
export function PageHeader({
  items,
  title,
  subtitle,
  leading,
  action,
  tour,
}: {
  items: readonly Crumb[]
  title: string
  /** one sentence: what this screen is for, not what the crumb already said */
  subtitle?: string | undefined
  /** a small visual identity beside the title, such as an account or payee tile */
  leading?: ReactNode
  action?: ReactNode
  tour?: Tour | undefined
}) {
  const { t } = useTranslation()
  const home = t('common.home')
  const onDashboard = useRouterState({
    select: (state) => state.location.pathname === '/dashboard',
  })
  // a screen that is the dashboard, or already starts with its crumb, keeps its own trail
  const own = onDashboard || items[0]?.label === home
  const trail = own ? items : [{ label: home, to: '/dashboard' }, ...items]
  const [open, setOpen] = useState(false)

  return (
    <header className="flex flex-wrap items-end justify-between gap-3 lg:gap-4">
      <div className="min-w-0 space-y-1 lg:space-y-2">
        <Breadcrumb items={trail} />
        <div className="flex min-w-0 items-center gap-2.5">
          {leading}
          <Text
            as="h1"
            tone="display"
            className="ui-title min-w-0 text-[1.5rem] leading-tight break-words sm:text-[1.75rem] lg:text-[2.125rem] xl:text-[2.625rem]"
          >
            {title}
          </Text>
          {tour === undefined ? null : (
            <Popover
              open={open}
              onOpenChange={setOpen}
              title={title}
              trigger={
                <button
                  type="button"
                  aria-label={t('common.tour')}
                  className="text-text-faint hover:text-text focus-visible:ring-accent shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  <CircleHelp className="size-4 sm:size-5" aria-hidden="true" strokeWidth={1.75} />
                </button>
              }
            >
              <ul className="space-y-2">
                {tourPointKeys(tour.id).map((point) => (
                  <li key={point} className="text-text-muted flex gap-2">
                    <span aria-hidden="true" className="text-text-faint">
                      -
                    </span>
                    <span>{t(point as never)}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-3">
                <Button
                  tone="quiet"
                  size="sm"
                  onClick={() => {
                    setOpen(false)
                  }}
                >
                  {t('common.gotIt')}
                </Button>
              </div>
            </Popover>
          )}
        </div>
        {subtitle === undefined ? null : (
          <Text
            as="p"
            tone="muted"
            className="max-w-prose text-[0.8125rem] leading-snug lg:text-sm lg:leading-relaxed"
          >
            {subtitle}
          </Text>
        )}
      </div>
      {action}
    </header>
  )
}
