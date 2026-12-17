import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { cn } from '@/shared/lib/cn'

import { steps } from '../model/steps'

/** The four steps as a list, the ones behind ticked and the current one lit. */
export function SetupProgress({ at }: { at: number }) {
  const { t } = useTranslation()

  return (
    <List as="ol" className="max-w-xs space-y-3 text-xs">
      {steps.map((step, index) => {
        const done = index < at
        const now = index === at

        return (
          <ListItem key={step.id} className="flex items-center gap-3">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[0.625rem]',
                done && 'border-accent text-accent',
                now && 'border-accent bg-accent text-surface',
                !done && !now && 'border-border text-text-faint',
              )}
            >
              {done ? <Check className="size-3" /> : index + 1}
            </span>
            <span
              className={cn('tracking-[0.08em] uppercase', now ? 'text-text' : 'text-text-faint')}
            >
              {t(`setup.steps.${step.id}`)}
            </span>
          </ListItem>
        )
      })}
    </List>
  )
}
