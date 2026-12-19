import type { ReactNode } from 'react'

import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

export type StatDelta = {
  text: string
  tone?: 'good' | 'bad' | 'neutral' | undefined
}

export type StatItem = {
  key: string
  label: string
  value: string
  caption?: ReactNode | undefined
  delta?: StatDelta | undefined
}

const deltaTones = {
  good: 'text-success',
  bad: 'text-danger',
  neutral: 'text-text-faint',
} as const

/** The headline figures of a report, on one plate, with the same rhythm on every tab. */
export function StatGrid({
  items,
  className,
}: {
  items: readonly StatItem[]
  className?: string | undefined
}) {
  return (
    <Panel
      className={cn(
        'grid grid-cols-2 gap-x-5 gap-y-4 p-4 sm:gap-x-8 sm:p-5',
        items.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3',
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.key} className="min-w-0 space-y-1">
          <Text
            as="p"
            tone="caption"
            decoration="uppercase"
            className="text-text-faint text-[0.625rem] leading-none tracking-[0.14em]"
          >
            {item.label}
          </Text>
          <Text
            as="p"
            tone="figure"
            className="text-text text-lg leading-tight break-words sm:text-xl"
          >
            {item.value}
          </Text>
          {item.caption === undefined ? null : (
            <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
              {item.caption}
            </Text>
          )}
          {item.delta === undefined ? null : (
            <Text
              as="p"
              tone="caption"
              className={cn('text-[0.6875rem]', deltaTones[item.delta.tone ?? 'neutral'])}
            >
              {item.delta.text}
            </Text>
          )}
        </div>
      ))}
    </Panel>
  )
}
