import type { ReactNode } from 'react'

import { Breadcrumb } from '@/components/primitives/breadcrumb'
import { Text } from '@/components/primitives/text'

type Crumb = {
  label: string
  to?: string | undefined
}

/**
 * The top of every signed-in screen: the trail back to the dashboard, a name for the screen, one
 * sentence under it, and one action.
 *
 * A phone shows the title too, one size down: the crumb alone told a reader where they were but not
 * what they were looking at, and a 24px line costs less than a wrong screen.
 */
export function PageHeader({
  items,
  title,
  subtitle,
  action,
}: {
  items: readonly Crumb[]
  title: string
  /** one sentence: what this screen is for, not what the crumb already said */
  subtitle?: string | undefined
  action?: ReactNode
}) {
  const trail = items[0]?.label === 'Home' ? items : [{ label: 'Home', to: '/dashboard' }, ...items]

  return (
    <header className="flex flex-wrap items-end justify-between gap-3 lg:gap-4">
      <div className="min-w-0 space-y-1 lg:space-y-2">
        <Breadcrumb items={trail} />
        <Text
          as="h1"
          tone="display"
          className="text-[1.5rem] leading-tight sm:text-[1.75rem] lg:text-[2.125rem] xl:text-[2.625rem]"
        >
          {title}
        </Text>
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
