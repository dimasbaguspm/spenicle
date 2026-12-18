import type { ReactNode } from 'react'

import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

/** The two halves every concept step uses: an example to look at on the left, the idea on the right. */
export function StepSpread({ visual, children }: { visual: ReactNode; children: ReactNode }) {
  return (
    <Panel className="overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="border-border bg-surface-sunken/30 order-2 border-t p-5 sm:p-7 lg:order-1 lg:border-t-0 lg:border-r">
          {visual}
        </div>
        <div className="order-1 p-5 sm:p-7 lg:order-2">{children}</div>
      </div>
    </Panel>
  )
}

/** The heading and one-sentence promise at the top of a step. */
export function StepIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Text as="h2" tone="title" className="text-2xl leading-tight sm:text-[1.75rem]">
        {title}
      </Text>
      <Text as="p" tone="muted" className="max-w-prose leading-relaxed">
        {children}
      </Text>
    </div>
  )
}
